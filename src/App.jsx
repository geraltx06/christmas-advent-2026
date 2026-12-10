import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Stage from './Stage'
import { PAPER } from './lib/scene'
import StampBook, { warmAlbum } from './album/StampBook'
import { createControls } from './lib/controls'
import { DAYS } from './lib/days'
import { encodeCard, decodeCard } from './lib/share'
import { DEFAULT_STAMPS, messageFits } from './lib/card'

// t: for, m: message, f: sent by, s: stamps in the three slots ('0' = empty, 'c' = the cat).
// k/ti/b/n are the old polaroid's film or song pick, kept in links but not on the new card.
const startDay = () => Math.min(12, Math.max(1, Number(new URLSearchParams(location.search).get('day')) || 1))
const BLANK = { d: 1, t: '', f: '', m: '', s: DEFAULT_STAMPS, k: 'movie', ti: '', b: '', n: '' }
// the message limit is from the design ("around 100 characters"); the lines fit about twice that
const LIMIT = { t: 24, f: 24, m: 100 }
// Tab walks the card like you would with a pen
const ORDER = ['t', 'm', 'f']
const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

export default function App() {
  const ctrl = useMemo(createControls, [])
  const [card, setCard] = useState(() => ({ ...BLANK, d: startDay() }))
  const [mode, setMode] = useState('compose')
  const [fontsReady, setFontsReady] = useState(false)
  const [staged, setStaged] = useState(false)
  const [editing, setEditing] = useState(null)
  const [posted, setPosted] = useState(null) // { code, link }
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [albumBuilt, setAlbumBuilt] = useState(false)
  const [album, setAlbum] = useState(() => location.hash === '#album' || import.meta.env.VITE_OPEN_ALBUM === '1')
  const field = useRef()
  const timers = useRef([])
  const editingRef = useRef(null)
  if (typeof window !== 'undefined') window.__postcard = ctrl

  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms))
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  const day = DAYS[card.d - 1]

  useEffect(() => {
    const load = Promise.all([
      document.fonts.load('400 55px "Coming Soon"'), document.fonts.load('400 55px "Courier Prime"'),
      document.fonts.load('600 60px Fraunces'), document.fonts.load('italic 400 30px Fraunces'),
    ])
    Promise.race([load, new Promise((r) => setTimeout(r, 2500))]).then(() => setFontsReady(true))
  }, [])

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
    ctrl.show('writing')
  }
  const onType = (e) => {
    const key = editingRef.current
    if (!key) return
    let v = e.target.value
    if (key !== 'm') v = v.replace(/\n/g, '')
    v = v.slice(0, LIMIT[key])
    // the note has to fit its lines on the card; anything past the last line is refused
    if (key === 'm' && !messageFits(v)) { e.target.value = card.m; return }
    setCard((c) => ({ ...c, [key]: v }))
  }
  const onKey = (e) => {
    if (e.key === 'Escape' || (e.key === 'Enter' && editingRef.current !== 'm')) { e.preventDefault(); e.target.blur() }
    if (e.key === 'Tab') {
      e.preventDefault()
      const next = ORDER[(ORDER.indexOf(editingRef.current) + (e.shiftKey ? ORDER.length - 1 : 1)) % ORDER.length]
      startEditing(next)
    }
  }
  const onBlur = () => {
    ctrl.blurAt = performance.now()
    editingRef.current = null
    ctrl.editing = null
    setEditing(null)
  }
  // stamps: tap the empty corner to stick one on (up to three), tap a stamp to peel it off.
  // A card always keeps at least one.
  const setSlot = (s, i, v) => s.slice(0, i) + v + s.slice(i + 1)
  const stick = () => setCard((c) => {
    const i = c.s.indexOf('0')
    return i < 0 ? c : { ...c, s: setSlot(c.s, i, 'c') }
  })
  const peel = (i) => setCard((c) => (c.s.replace(/0/g, '').length > 1 ? { ...c, s: setSlot(c.s, i, '0') } : c))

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
    Promise.race([Promise.all([ctrl.diorama?.ready, ctrl.cardReady]), new Promise((r) => setTimeout(r, 8000))])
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
      setNotice(card.m.trim() ? 'Sign it first: tap the "sent by" line.' : 'Write them a note first: tap the card.')
      later(3200, () => setNotice(''))
      ctrl.show('writing')
      return
    }
    setBusy(true)
    field.current?.blur()
    const code = await encodeCard(card)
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
    : 'Tap the card to write on it · tap a stamp to peel it off · drag to turn it · tap the mailbox to post'

  const openAlbum = () => { history.replaceState(null, '', '#album'); setAlbum(true) }
  const closeAlbum = () => { history.replaceState(null, '', location.pathname + location.search); setAlbum(false) }

  return (
    <div className={`app ${mode}`}>
      <Stage ctrl={ctrl} paused={album} card={card} day={day} fontsReady={fontsReady}
        editing={editing} editable={mode === 'compose' && !posted}
        onField={startEditing} onStick={stick} onPeel={peel}>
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
              <button className="btn quiet" onClick={() => ctrl.flip()}>Turn it over</button>
              <button className="btn" onClick={replyBack}>Send one back</button>
            </div>
            <p className="hint">Drag to turn it in your hands.</p>
          </div>
        ) : posted ? (
          <div className="slip">
            <p className="done">Posted. The flag is up.</p>
            <div className="link"><input readOnly value={posted.link} onFocus={(e) => e.target.select()} aria-label="Link to send" /><button className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button></div>
            <div className="row">
              <button className="btn quiet" onClick={() => { location.hash = 'c-' + posted.code }}>Open it as them</button>
              <button className="btn quiet" onClick={unpost}>Take it back out</button>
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
