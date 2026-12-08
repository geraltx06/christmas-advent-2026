import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Stage from './Stage'
import { PAPER } from './lib/scene'
import StampBook, { warmAlbum } from './album/StampBook'
import { createControls } from './lib/controls'
import { DAYS, isOpen } from './lib/days'
import { encodeCard, decodeCard } from './lib/share'

const BLANK = { d: 1, t: '', f: '', m: '', k: 'movie', ti: '', b: '', n: '' }
const LIMIT = { t: 24, f: 24, m: 220, ti: 40, b: 30, n: 40 }
// Tab walks the card like you would with a pen
const ORDER = ['m', 't', 'f', 'ti', 'b', 'n']
const ON_POLAROID = new Set(['ti', 'b', 'n'])
const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

export default function App() {
  const ctrl = useMemo(createControls, [])
  const [card, setCard] = useState(BLANK)
  const [mode, setMode] = useState('compose')
  const [fontsReady, setFontsReady] = useState(false)
  const [staged, setStaged] = useState(false)
  const [lifted, setLifted] = useState(false)
  const [editing, setEditing] = useState(null)
  const [caretOn, setCaretOn] = useState(true)
  const [posted, setPosted] = useState(null) // { code, link }
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [albumBuilt, setAlbumBuilt] = useState(false)
  const [album, setAlbum] = useState(() => location.hash === '#album' || import.meta.env.VITE_OPEN_ALBUM === '1')
  const field = useRef()
  const timers = useRef([])
  const editingRef = useRef(null)
  ctrl.onLift = (v) => { setLifted(v); if (!v && ON_POLAROID.has(editingRef.current)) field.current?.blur() }
  if (typeof window !== 'undefined') window.__postcard = ctrl

  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms))
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  const day = DAYS[card.d - 1]

  useEffect(() => {
    const load = Promise.all([
      document.fonts.load('700 60px Caveat'), document.fonts.load('500 60px Caveat'),
      document.fonts.load('600 60px Fraunces'), document.fonts.load('italic 400 30px Fraunces'),
    ])
    Promise.race([load, new Promise((r) => setTimeout(r, 2500))]).then(() => setFontsReady(true))
  }, [])

  // blinking caret while writing
  useEffect(() => {
    if (!editing) return
    setCaretOn(true)
    const id = setInterval(() => setCaretOn((v) => !v), 530)
    return () => clearInterval(id)
  }, [editing, card])

  // ---------- writing on the card ----------
  const startEditing = (key) => {
    const el = field.current
    el.value = card[key] || ''
    el.maxLength = LIMIT[key]
    el.focus({ preventScroll: true })
    const end = el.value.length
    el.setSelectionRange(end, end)
    editingRef.current = key
    ctrl.editing = key
    setEditing(key)
    if (ON_POLAROID.has(key)) ctrl.setLifted(true)
    else { ctrl.show('writing'); ctrl.zoom = coarse ? 1 : 0.9 }
  }
  const onType = (e) => {
    const key = editingRef.current
    if (!key) return
    let v = e.target.value
    if (key !== 'm') v = v.replace(/\n/g, '')
    v = v.slice(0, LIMIT[key])
    setCard((c) => ({ ...c, [key]: v }))
  }
  const onKey = (e) => {
    if (e.key === 'Escape' || (e.key === 'Enter' && editingRef.current !== 'm')) { e.preventDefault(); e.target.blur() }
    if (e.key === 'Tab') {
      e.preventDefault()
      const next = ORDER[(ORDER.indexOf(editingRef.current) + (e.shiftKey ? ORDER.length - 1 : 1)) % ORDER.length]
      if (!ON_POLAROID.has(next)) ctrl.setLifted(false)
      startEditing(next)
    }
  }
  const onBlur = () => {
    ctrl.blurAt = performance.now()
    editingRef.current = null
    ctrl.editing = null
    setEditing(null)
    ctrl.zoom = 1
  }
  const nextDay = () => {
    const open = DAYS.filter(isOpen)
    const i = open.findIndex((d) => d.n === card.d)
    const d = open[(i + 1) % open.length]
    setCard((c) => ({ ...c, d: d.n }))
  }
  const toggleKind = () => setCard((c) => ({ ...c, k: c.k === 'song' ? 'movie' : 'song' }))

  // ---------- routes ----------
  const route = useCallback(async () => {
    clearTimers()
    const h = location.hash.slice(1)
    if (h === 'album') setAlbum(true) // the stamp book opens over a normal compose scene
    if (h.startsWith('c-')) {
      try {
        const c = await decodeCard(h.slice(2))
        setCard(c)
        setMode('receive')
        setPosted(null)
        ctrl.setLifted(false)
        // it arrives out of the mailbox, art side first, then turns to show the note
        ctrl.flight = 1; ctrl.flightTo = 1; ctrl.door = 1; ctrl.doorTo = 1; ctrl.flag = 1; ctrl.flagTo = 1
        ctrl.ry = 0; ctrl.ty = 0; ctrl.y = 0; ctrl.vp = 0; ctrl.zoom = 1.22
        later(500, () => { ctrl.flightTo = 0 })
        later(1700, () => { ctrl.doorTo = 0; ctrl.flagTo = 0 })
        later(2900, () => ctrl.show('writing'))
        return
      } catch {
        setNotice('That postcard link looks smudged, so here is a blank card instead.')
      }
    }
    setMode('compose')
    ctrl.zoom = 1
    ctrl.flight = 0; ctrl.flightTo = 0; ctrl.doorTo = 0; ctrl.flagTo = 0
    ctrl.intro()
    later(1500, () => ctrl.show('writing'))
  }, [ctrl])

  // the curtain stays shut until the fonts, the painted diorama and the card's first frames are in
  useEffect(() => {
    if (!fontsReady) return
    let live = true
    Promise.race([ctrl.diorama?.ready, new Promise((r) => setTimeout(r, 8000))])
      .then(() => requestAnimationFrame(() => requestAnimationFrame(() => live && setStaged(true))))
    return () => { live = false }
  }, [fontsReady, ctrl])

  useEffect(() => {
    if (!staged) return
    ctrl.diorama?.open()
    // the card comes on once the curtains are well on their way
    const cue = setTimeout(() => { ctrl.held = false; route() }, ctrl.diorama ? 900 : 0)
    // once the curtains and the card have settled, get the stamp book's pictures ready in the background
    // and build the book itself, hidden, so opening it is instant
    const warm = setTimeout(() => { warmAlbum(); startTransition(() => setAlbumBuilt(true)) }, 4000)
    window.addEventListener('hashchange', route)
    return () => { clearTimeout(cue); clearTimeout(warm); window.removeEventListener('hashchange', route) }
  }, [staged, route, ctrl])

  // ---------- posting ----------
  const ready = card.m.trim() && card.f.trim()
  const post = async () => {
    if (busy || posted) return
    if (!ready) {
      setNotice(card.m.trim() ? 'Sign it first: tap the From line.' : 'Write them a note first: tap the card.')
      later(3200, () => setNotice(''))
      ctrl.show('writing')
      return
    }
    setBusy(true)
    field.current?.blur()
    const code = await encodeCard(card)
    ctrl.setLifted(false)
    ctrl.show('writing')
    ctrl.doorTo = 1
    later(350, () => { ctrl.flightTo = 1 })
    later(1850, () => {
      ctrl.doorTo = 0; ctrl.flagTo = 1
      setPosted({ code, link: `${location.href.split('#')[0]}#c-${code}` })
      setCopied(false)
      setBusy(false)
    })
  }
  ctrl.onMailbox = staged && mode === 'compose' ? post : null
  const unpost = () => {
    ctrl.doorTo = 1; ctrl.flagTo = 0
    later(250, () => { ctrl.flightTo = 0 })
    later(1700, () => { ctrl.doorTo = 0 })
    setPosted(null)
  }
  const copy = async (e) => {
    const input = e.currentTarget.parentElement.querySelector('input')
    try { await navigator.clipboard.writeText(posted.link); setCopied(true) } catch { input.select() }
  }
  const replyBack = () => {
    setCard((c) => ({ ...BLANK, d: c.d, t: c.f, f: c.t }))
    location.hash = ''
  }

  const hint = !staged ? 'Warming up the post office…'
    : posted ? null
    : notice ? notice
    : editing ? (coarse ? 'Writing on the card. Tap anywhere else when you are done.' : 'Writing on the card · Tab for the next line · Esc when done')
    : lifted ? 'Tap the caption to write · tap the photo to switch film or song'
    : 'Tap the card to write on it · tap the stamp to change the day · drag to turn it · tap the mailbox to post'

  const openAlbum = () => { history.replaceState(null, '', '#album'); setAlbum(true) }
  const closeAlbum = () => { history.replaceState(null, '', location.pathname + location.search); setAlbum(false) }

  return (
    <div className={`app ${mode}`}>
      <Stage ctrl={ctrl} paused={album} card={card} day={day} fontsReady={fontsReady}
        editing={editing} caretOn={caretOn} editable={mode === 'compose' && !posted}
        onField={startEditing} onStamp={nextDay} onKind={toggleKind}>
        <div className="brand">
          <span className="mark">Twelve Days</span>
          <span className="sub">Day {day.n} · {day.line}</span>
        </div>
        {!PAPER && <p className="credit">
          <a href="https://sketchfab.com/3d-models/wooden-christmas-tree-decoration-with-lights-c59b8862339f45a29162049af7856c3d" target="_blank" rel="noopener">Wooden tree</a> by kons127,{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>
        </p>}

        {!album && (
          <button className="book-btn" onClick={openAlbum} onPointerDown={(e) => e.stopPropagation()} aria-label="Open your stamp book">
            <span className="mini-book">12</span>
            <span>Stamps</span>
          </button>
        )}

        <textarea ref={field} className="ghost-input" aria-label={editing ? `Writing ${editing}` : 'Card text'}
          value={editing ? card[editing] : ''} onChange={onType} onKeyDown={onKey} onBlur={onBlur}
          autoComplete="off" spellCheck={false} />

        {mode === 'receive' ? (
          <div className="arrival">
            <p className="from">A postcard from {card.f || 'someone'}</p>
            <p className="meta">Day {day.n} of twelve · {day.line}</p>
            <div className="row">
              <button className="btn ghost" onClick={() => ctrl.flip()}>Turn it over</button>
              <button className="btn" onClick={replyBack}>Send one back</button>
            </div>
            <p className="hint">{lifted ? 'Tap anywhere to tuck it back' : 'Drag to turn it in your hands. Tap the polaroid to hold it up.'}</p>
          </div>
        ) : posted ? (
          <div className="slip">
            <p className="done">Posted. The flag is up.</p>
            <div className="link"><input readOnly value={posted.link} onFocus={(e) => e.target.select()} aria-label="Link to send" /><button className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button></div>
            <div className="row">
              <button className="btn ghost" onClick={() => { location.hash = 'c-' + posted.code }}>Open it as them</button>
              <button className="btn ghost" onClick={unpost}>Take it back out</button>
            </div>
            <p className="small">In this preview the link only opens here. It becomes a real address once the site is hosted.</p>
          </div>
        ) : (
          hint && <p className={`hint floating ${notice ? 'warn' : ''}`}>{hint}</p>
        )}
      </Stage>
      {(album || albumBuilt) && <StampBook open={album} onClose={closeAlbum} />}
    </div>
  )
}
