import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Stage from './Stage'
import { PAPER } from './lib/scene'
import StampBook, { warmAlbum } from './album/StampBook'
import { createControls } from './lib/controls'
import { DAYS, isOpen } from './lib/days'
import { encodeCard, decodeCard } from './lib/share'
import { inbox as readInbox, file as fileMail } from './lib/inbox'
import { collected } from './album/stamps'
import { AREAS } from './paper/mailroom'

const BLANK = { d: 1, t: '', f: '', m: '', k: 'movie', ti: '', b: '', n: '' }
const LIMIT = { t: 24, f: 24, m: 220, ti: 40, b: 30, n: 40 }
// Tab walks the card like you would with a pen
const ORDER = ['m', 't', 'f', 'ti', 'b', 'n']
const ON_POLAROID = new Set(['ti', 'b', 'n'])
const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const easeIn = (t) => t * t * t, easeOut = (t) => 1 - (1 - t) ** 3
// what each department of the post office says when you look closer
const DEPT = {
  gallery: { line: () => 'A postcard for each of the twelve days. Tap one to write on it.', cta: 'Write today\'s card' },
  registry: { line: () => `${collected()} of 36 stamps collected. Tap a stamp to see it in your book.`, cta: 'Open the stamp book' },
  dispatch: { line: () => 'Write your card here, then pop it in the red post box.', cta: 'Write a postcard' },
  incoming: { line: (n) => (n > 1 ? `${n} postcards are waiting in the pigeonholes.` : 'A letter is waiting in hole 1. Cards people send you are filed here by day.'), cta: 'Open the newest' },
}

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
  const [albumFocus, setAlbumFocus] = useState(null)
  // where you are: the village (card in hand, mailbox outside) or inside the post office, either
  // looking around ('room') or at the desk with a card in hand ('desk')
  const [place, setPlace] = useState('village')
  const [station, setStation] = useState('room')
  const [roomFocus, setRoomFocus] = useState(null)
  const [going, setGoing] = useState(false)
  const [mail, setMail] = useState([])
  const placeRef = useRef('village')
  const stationRef = useRef('room')
  const goingRef = useRef(false)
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
  const refreshMail = useCallback(async () => {
    const list = await readInbox()
    setMail(list)
    ctrl.mailroom?.setInbox(list)
    return list
  }, [ctrl])

  const route = useCallback(async () => {
    clearTimers()
    const h = location.hash.slice(1)
    if (h === 'album') setAlbum(true) // the stamp book opens over a normal compose scene
    const inside = placeRef.current === 'mailroom'
    if (h.startsWith('c-')) {
      try {
        const c = await decodeCard(h.slice(2))
        // every card you open is filed in the post office's pigeonholes
        if (c.f !== 'The Post Office') { fileMail(h.slice(2), c); refreshMail() }
        setCard(c)
        setMode('receive')
        setPosted(null)
        ctrl.setLifted(false)
        ctrl.away = false; ctrl.held = false
        ctrl.ry = 0; ctrl.ty = 0; ctrl.y = 0; ctrl.vp = 0; ctrl.zoom = 1.22
        ctrl.flight = 1; ctrl.flightTo = 1
        if (inside) {
          // it slides out of its pigeonhole, art side first, then turns to show the note
          later(300, () => { ctrl.flightTo = 0 })
          later(2300, () => ctrl.show('writing'))
          return
        }
        // it arrives out of the mailbox, art side first, then turns to show the note
        ctrl.door = 1; ctrl.doorTo = 1; ctrl.flag = 1; ctrl.flagTo = 1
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
    if (inside && stationRef.current !== 'desk') return
    ctrl.away = false
    ctrl.intro()
    later(1500, () => ctrl.show('writing'))
  }, [ctrl, refreshMail])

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
    // and paint the post office in the background, so walking in is instant
    const office = setTimeout(() => { ctrl.mailroom?.start(); refreshMail() }, 2600)
    window.addEventListener('hashchange', route)
    return () => { clearTimeout(cue); clearTimeout(warm); clearTimeout(office); window.removeEventListener('hashchange', route) }
  }, [staged, route, ctrl, refreshMail])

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
  ctrl.onMailbox = staged && mode === 'compose' && !going && (place === 'village' || station === 'desk') ? post : null
  ctrl.onCottage = staged && place === 'village' && !going && !album ? () => enter() : null

  // ---------- the post office ----------
  // a wash of light the stage passes through between the two sets
  const veil = (kind, to, ms, at) => {
    const v = ctrl.veil
    if (!v) return Promise.resolve()
    if (kind) v.className = `scene-veil ${kind}`
    if (at) { v.style.setProperty('--vx', `${at[0]}px`); v.style.setProperty('--vy', `${at[1]}px`) }
    const from = +getComputedStyle(v).opacity
    v.getAnimations().forEach((a) => a.cancel())
    return v.animate([{ opacity: from }, { opacity: to }], { duration: ms, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }).finished.catch(() => {})
  }
  const setGo = (v) => { goingRef.current = v; setGoing(v) }
  const toStation = (v) => { stationRef.current = v; setStation(v) }

  const enter = async () => {
    const d = ctrl.diorama, m = ctrl.mailroom
    if (!d || !m || goingRef.current || placeRef.current === 'mailroom') return
    setGo(true)
    clearTimers()
    field.current?.blur()
    ctrl.setLifted(false)
    if (posted) { setPosted(null); ctrl.flight = 0; ctrl.flightTo = 0; ctrl.doorTo = 0; ctrl.flagTo = 0 }
    ctrl.away = true
    m.start()
    refreshMail()
    const door = d.cottageDoor()
    // walk up the path to the lit door: the village swells around it, the doorway's light fills the stage
    const walk = d.push(3.6, 1250, easeIn)
    later(520, () => veil('warm', 1, 700, door))
    await Promise.all([walk, m.ready, sleep(1250)])
    d.setShown(false)
    d.push(1, 0)
    placeRef.current = 'mailroom'
    setPlace('mailroom'); toStation('room'); setRoomFocus(null)
    ctrl.scene = m
    m.setSlot('postbox')
    m.station('room')
    const settle = m.enter()
    await sleep(80)
    veil(null, 0, 1000)
    await settle
    m.setEnabled(true)
    setGo(false)
  }

  const leave = async () => {
    const d = ctrl.diorama, m = ctrl.mailroom
    if (!d || !m || goingRef.current || placeRef.current !== 'mailroom') return
    setGo(true)
    clearTimers()
    m.setEnabled(false)
    field.current?.blur()
    ctrl.setLifted(false)
    if (stationRef.current === 'desk') { ctrl.away = true; await sleep(380) }
    if (mode === 'receive') history.replaceState(null, '', location.pathname + location.search)
    const out = m.leave()
    await sleep(200)
    await veil('cold', 1, 520)
    await out
    m.hide()
    d.setShown(true)
    await d.push(2.4, 0)
    placeRef.current = 'village'
    ctrl.scene = d
    setPlace('village'); toStation('room'); setRoomFocus(null)
    if (posted || mode === 'receive') { setPosted(null); setMode('compose'); setCard((c) => ({ ...BLANK, d: c.d })) }
    ctrl.flight = 0; ctrl.flightTo = 0; ctrl.doorTo = 0; ctrl.flagTo = 0; ctrl.zoom = 1
    // stepping back out: the village settles back from the door, the card drops into your hands
    d.push(1, 1500, easeOut)
    veil(null, 0, 900)
    ctrl.away = false; ctrl.held = false
    ctrl.intro()
    later(1500, () => ctrl.show('writing'))
    await sleep(900)
    setGo(false)
  }

  // pick a card up at the dispatch desk (optionally a particular day's design)
  const atDesk = async ({ day } = {}) => {
    const m = ctrl.mailroom
    if (!m || goingRef.current) return
    clearTimers()
    if (mode === 'receive') { history.replaceState(null, '', location.pathname + location.search); setMode('compose'); setCard((c) => ({ ...BLANK, d: c.d })) }
    if (day) setCard((c) => ({ ...c, d: day }))
    setPosted(null)
    m.setEnabled(false)
    m.setSlot('postbox')
    setRoomFocus(null)
    toStation('desk')
    m.station('desk', 800)
    // the card rises up off the desk into your hands, then turns to its writing side
    ctrl.flight = 0; ctrl.flightTo = 0; ctrl.doorTo = 0; ctrl.zoom = 1
    ctrl.held = false; ctrl.y = -2.9; ctrl.vp = 0; ctrl.away = false
    ctrl.ry = -0.4; ctrl.ty = 0; ctrl.rx = 0.5
    later(900, () => ctrl.show('writing'))
  }
  // put the card down and look around the room again
  const putDown = () => {
    const m = ctrl.mailroom
    if (!m || goingRef.current) return
    clearTimers()
    field.current?.blur()
    ctrl.setLifted(false)
    ctrl.away = true
    if (mode === 'receive') history.replaceState(null, '', location.pathname + location.search)
    later(420, () => {
      if (mode === 'receive' || posted) { setMode('compose'); setPosted(null); setCard((c) => ({ ...BLANK, d: c.d })) }
      ctrl.flight = 0; ctrl.flightTo = 0; ctrl.zoom = 1
      toStation('room')
      m.station('room')
      m.setEnabled(true)
    })
  }
  const openMail = async (day) => {
    const m = ctrl.mailroom
    const list = mail.length ? mail : await refreshMail()
    const item = day ? list.find((x) => x.d === day) : list.find((x) => !x.welcome) || list[0]
    if (!m || !item) return
    m.setEnabled(false)
    m.setSlot(String(item.d))
    setRoomFocus('incoming')
    toStation('desk')
    if (location.hash === '#c-' + item.code) route(); else location.hash = 'c-' + item.code
  }
  const openAlbumAt = (id) => { setAlbumFocus(id || null); history.replaceState(null, '', '#album'); setAlbum(true) }
  ctrl.onRoomAction = (kind, arg = {}) => {
    if (goingRef.current) return
    if (kind === 'focus') return setRoomFocus(arg.id)
    if (kind === 'leave') return leave()
    if (kind === 'compose') return atDesk({ day: arg.day })
    if (kind === 'stamp') return openAlbumAt(arg.id)
    if (kind === 'album') return openAlbumAt(null)
    if (kind === 'mail') return openMail(arg.day)
    if (kind === 'postbox') return atDesk()
    if (kind === 'open') {
      if (arg.id === 'registry') return openAlbumAt(null)
      if (arg.id === 'incoming') return openMail()
      return atDesk()
    }
  }
  const lookAt = (id) => { ctrl.mailroom?.focus(id); setRoomFocus(id) }
  // Escape steps back: out of a department, then off the desk
  useEffect(() => {
    if (place !== 'mailroom') return
    const key = (e) => {
      // (an Escape that just ended writing on the card belongs to the card)
      if (e.key !== 'Escape' || album || editingRef.current || e.target.closest?.('textarea, input')) return
      if (station === 'desk' && !ctrl.lifted) putDown()
      else if (station === 'room' && roomFocus) lookAt(null)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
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

  const inRoom = place === 'mailroom' && station === 'room'
  const hint = !staged ? 'Warming up the post office…'
    : going ? null
    : place === 'mailroom' && station === 'desk' && !posted && !notice && !editing && !lifted && mode === 'compose'
      ? 'Tap the card to write on it · tap the stamp to change the day · tap the red post box to post it'
    : posted ? null
    : notice ? notice
    : editing ? (coarse ? 'Writing on the card. Tap anywhere else when you are done.' : 'Writing on the card · Tab for the next line · Esc when done')
    : lifted ? 'Tap the caption to write · tap the photo to switch film or song'
    : 'Tap the card to write on it · tap the stamp to change the day · drag to turn it · tap the mailbox to post'

  const openAlbum = () => openAlbumAt(null)
  const closeAlbum = () => { history.replaceState(null, '', location.pathname + location.search); setAlbum(false) }

  return (
    <div className={`app ${mode} at-${place} ${place === 'mailroom' ? `station-${station}` : ''}`}>
      <Stage ctrl={ctrl} paused={album || (inRoom && !going)} cardHidden={inRoom && !going} card={card} day={day} fontsReady={fontsReady}
        editing={editing} caretOn={caretOn} editable={mode === 'compose' && !posted}
        onField={startEditing} onStamp={nextDay} onKind={toggleKind}>
        <div className="brand">
          <span className="mark">Twelve Days</span>
          <span className="sub">{place === 'mailroom' && station === 'room' ? 'The post office · Christmas Eve' : `Day ${day.n} · ${day.line}`}</span>
        </div>
        {place === 'mailroom' && station === 'desk' && !going && (
          <button className="back-btn" onClick={putDown} onPointerDown={(e) => e.stopPropagation()}>
            <span aria-hidden="true">←</span> {mode === 'receive' ? 'Put it in the pigeonhole' : 'Put the card down'}
          </button>
        )}
        {!PAPER && <p className="credit">
          <a href="https://sketchfab.com/3d-models/wooden-christmas-tree-decoration-with-lights-c59b8862339f45a29162049af7856c3d" target="_blank" rel="noopener">Wooden tree</a> by kons127,{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>
        </p>}

        {!album && (
          <div className="corner-btns">
            {staged && (place === 'village' ? (
              <button className="place-btn" onClick={enter} disabled={going} onPointerDown={(e) => e.stopPropagation()} aria-label="Go into the post office">
                <span className="mini-house" aria-hidden="true" />
                <span>Post office</span>
              </button>
            ) : (
              <button className="place-btn" onClick={leave} disabled={going} onPointerDown={(e) => e.stopPropagation()} aria-label="Go back outside">
                <span className="mini-door" aria-hidden="true" />
                <span>Outside</span>
              </button>
            ))}
            <button className="book-btn" onClick={openAlbum} onPointerDown={(e) => e.stopPropagation()} aria-label="Open your stamp book">
              <span className="mini-book">12</span>
              <span>Stamps</span>
            </button>
          </div>
        )}

        {inRoom && !going && (roomFocus ? (
          <div className="dept-slip" key={roomFocus} onPointerDown={(e) => e.stopPropagation()}>
            <button className="x" onClick={() => lookAt(null)} aria-label="Step back">×</button>
            <p className="t">{AREAS[roomFocus].label}</p>
            <p className="l">{DEPT[roomFocus].line(mail.length)}</p>
            <button className="btn" onClick={() => ctrl.onRoomAction('open', { id: roomFocus })}>{DEPT[roomFocus].cta}</button>
          </div>
        ) : (
          <nav className="dept-bar" aria-label="Departments" onPointerDown={(e) => e.stopPropagation()}>
            {Object.entries(AREAS).map(([id, a]) => <button key={id} onClick={() => lookAt(id)}>{a.label.replace('Royal ', '')}</button>)}
          </nav>
        ))}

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
        ) : inRoom ? null : posted ? (
          <div className="slip">
            <p className="done">{place === 'mailroom' ? 'Posted. It is in the red box.' : 'Posted. The flag is up.'}</p>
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
      {(album || albumBuilt) && <StampBook open={album} onClose={closeAlbum} focus={album ? albumFocus : null} />}
    </div>
  )
}
