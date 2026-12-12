import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Stage from './Stage'
import Inspector from './album/Inspector'
import { createControls } from './lib/controls'
import { DAYS } from './lib/days'
import { encodeCard, decodeCard } from './lib/share'
import { inbox as readInbox, file as fileMail, merge as mergeMail } from './lib/inbox'
import { collected, SLOTS as BOOK } from './album/stamps'
import StampArt from './album/StampArt'
import Unwrap from './album/Unwrap'
import { checkIn, firstReveal, forPosting, sync } from './lib/collection'
import { api, tz, say, DIRECTOR } from './lib/api'
import { portrait } from './lib/device'
import { AREAS } from './paper/mailroom'
import { hasMusic, warmMusic, toggleMusic } from './lib/music'
import { NO_STAMPS, messageFits } from './lib/card'

// t: for, m: message, f: sent by, s: the stamp-book ids stuck in the three slots (null = empty).
// re: this card answers one you got (not in the link; it earns the "Write back" stamp).
// k/ti/b/n are the old polaroid's film or song pick, kept in links but not on the new card.
const startDay = () => Math.min(12, Math.max(1, Number(new URLSearchParams(location.search).get('day')) || 1))
const BLANK = { d: 1, t: '', f: '', m: '', s: NO_STAMPS, k: 'movie', ti: '', b: '', n: '' }
// the note is capped at 600 to match the server (api/cards.js) and the database; it also has to fit the card's lines
const LIMIT = { t: 24, f: 24, m: 600 }
// Tab walks the card like you would with a pen
const ORDER = ['t', 'm', 'f']
// a card from the server (embedded in its /c/ page, or fetched), in the app's own shape
const CARD_PATH = /^\/c\/([1-9A-HJ-NP-Za-km-z]{7})\/?$/
async function fetchCard(id) {
  const pre = window.__CARD?.id === id ? window.__CARD : null
  if (pre?.missing) throw Object.assign(new Error(), { code: 'card_not_found' })
  const raw = pre || await api('cards?id=' + id, { method: 'GET' })
  if (raw.status !== 'live') throw Object.assign(new Error(), { code: { held: 'card_held', recalled: 'card_recalled' }[raw.status] || 'card_removed' })
  const s = [null, null, null]
  raw.card_stamps.forEach((x) => { s[x.position] = x.stamp_id })
  return { ...BLANK, id: raw.id, d: raw.day_n, t: raw.to_name, f: raw.from_name, m: raw.message, s }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const easeIn = (t) => t * t * t, easeOut = (t) => 1 - (1 - t) ** 3
// what each department of the post office says when you look closer
const DEPT = {
  gallery: { line: () => 'A postcard for each of the twelve days.', cta: 'Write today\'s card' },
  registry: { line: () => `${collected()} of 36 stamps. Tap one to look closer.` },
  dispatch: { line: () => '', cta: 'Write a postcard' },
  incoming: { line: (n) => (n > 1 ? `${n} postcards are waiting in the pigeonholes.` : 'A letter is waiting.'), cta: 'Open the newest' },
}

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
  const [unwraps, setUnwraps] = useState([]) // new stamps waiting to be unwrapped, one present at a time
  const [drawer, setDrawer] = useState(false) // your stamps, to pick one for the card
  const [, setBook] = useState(0) // bumped when the collection changes, so the book redraws
  const [inspect, setInspect] = useState(null) // { index, rect }: a stamp lifted off the board to look at
  // where you are: the village (card in hand, mailbox outside) or inside the post office, either
  // looking around ('room') or at the desk with a card in hand ('desk')
  const [place, setPlace] = useState('mailroom')
  const [station, setStation] = useState('room')
  const [roomFocus, setRoomFocus] = useState(null)
  const [going, setGoing] = useState(false)
  const [mail, setMail] = useState([])
  const placeRef = useRef('mailroom')
  const stationRef = useRef('room')
  const goingRef = useRef(false)
  const field = useRef()
  const timers = useRef([])
  const editingRef = useRef(null)
  if (import.meta.env.DEV) window.__postcard = ctrl

  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms))
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  const day = DAYS[card.d - 1]

  useEffect(() => {
    const load = Promise.all([
      document.fonts.load('400 55px Doodle'), document.fonts.load('400 55px "Courier Prime"'),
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
  // stamps: tap the stamp corner to pick one of yours to stick on (up to three, each stamp once),
  // tap a stamp to peel it off again. A card needs at least one to be posted.
  const stick = () => { if (card.s.includes(null)) setDrawer(true) }
  const stickOn = (id) => {
    setCard((c) => {
      const i = c.s.indexOf(null)
      return i < 0 || c.s.includes(id) ? c : { ...c, s: c.s.map((x, j) => (j === i ? id : x)) }
    })
    setDrawer(false)
  }
  const peel = (i) => setCard((c) => ({ ...c, s: c.s.map((x, j) => (j === i ? null : x)) }))
  // new stamps arrive as a present to unwrap, once ever for each stamp (the admin stage can replay them)
  const announce = (ids, from) => {
    if (!ids.length) return
    setBook((n) => n + 1)
    const fresh = DIRECTOR ? ids : firstReveal(ids)
    // back in the book, but already unwrapped before: straight onto the board
    const quiet = ids.filter((id) => !fresh.includes(id))
    if (quiet.length) ctrl.mailroom?.hangStamps(quiet).then((hang) => hang?.()).catch(() => {})
    const stamps = fresh.map((id) => BOOK.find((b) => b.id === id)).filter(Boolean)
    if (!stamps.length) return
    setUnwraps((q) => [...q, { stamps, from, key: Date.now() + Math.random() }])
  }
  const unwrapped = useCallback(() => setUnwraps((q) => q.slice(1)), [])

  const opened = async (id) => {
    try {
      const r = await api('open', { body: { id, tz: tz() } })
      mergeMail(r.mail); refreshMail()
      announce(sync(r.stamps), r.gifts.length ? r.from : null)
    } catch { /* offline: the card still shows; its stamps come next visit */ }
  }
  // open a card in the pigeonholes or one you just posted: short ids are real paths, old codes are hashes
  const goCard = ({ id, code }) => {
    if (id) { history.pushState(null, '', '/c/' + id); route() }
    else if (location.hash === '#c-' + code) route()
    else location.hash = 'c-' + code
  }
  const lastPath = useRef(location.pathname)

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
    const inside = placeRef.current === 'mailroom'
    lastPath.current = location.pathname
    const pid = !h.startsWith('c-') && location.pathname.match(CARD_PATH)?.[1]
    if (h.startsWith('c-') || pid) {
      try {
        const c = pid ? await fetchCard(pid) : await decodeCard(h.slice(2))
        // every card you open is filed in the post office's pigeonholes
        if (c.f !== 'The Post Office') { fileMail(c.id || h.slice(2), c); refreshMail() }
        // once it has really been seen (not just loaded), its stamps are yours
        if (c.id) later(3200, () => opened(c.id))
        setCard(c)
        setMode('receive')
        setPosted(null)
        ctrl.setLifted(false)
        ctrl.away = false; ctrl.held = false
        ctrl.ry = 0; ctrl.ty = 0; ctrl.y = 0; ctrl.vp = 0; ctrl.zoom = 1.22
        ctrl.flight = 1; ctrl.flightTo = 1
        if (inside) {
          // opened a link from the room: walk to the desk, the card comes out of its pigeonhole
          if (stationRef.current !== 'desk') {
            const m = ctrl.mailroom
            m.setEnabled(false); m.setSlot(String(c.d)); setRoomFocus('incoming')
            toStation('desk'); m.station('desk', 800)
          }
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
      } catch (e) {
        setNotice(e.code ? say(e.code) : 'That postcard link looks smudged, so here is a blank card instead.')
        later(5000, () => setNotice(''))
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
    Promise.race([Promise.all([(ctrl.mailroom || ctrl.diorama)?.ready, ctrl.cardReady]), new Promise((r) => setTimeout(r, 8000))])
      .then(() => {
        // The room sits hidden until the curtains move, and showing it makes the browser paint and upload every
        // sheet at once: a stall right as they open. Show it now, behind the shut curtains, and let it settle first.
        ctrl.mailroom?.el.classList.add('shown')
        return new Promise((r) => setTimeout(r, 700))
      })
      .then(() => requestAnimationFrame(() => requestAnimationFrame(() => live && setStaged(true))))
    return () => { live = false }
  }, [fontsReady, ctrl])

  useEffect(() => {
    if (!staged) return
    ctrl.diorama?.open()
    // the post office is where every visit begins: step in as the curtains draw back
    const m = ctrl.mailroom
    if (placeRef.current === 'mailroom' && m) { m.enter().then(() => m.setEnabled(stationRef.current === 'room')) }
    // the card comes on once the curtains are well on their way
    const cue = setTimeout(() => { ctrl.held = false; route() }, ctrl.diorama ? 900 : 0)
    // checking in: the post office hands you the day stamps that are open where you are
    const checkin = setTimeout(async () => {
      if (DIRECTOR) return
      try {
        const me = await api('me', { body: { tz: tz() } })
        mergeMail(me.mail); refreshMail()
        announce(sync(me.stamps))
      } catch { announce(checkIn()) }
    }, 2200)
    // and paint the post office in the background, so walking in is instant
    const office = setTimeout(() => { refreshMail(); warmMusic() }, 0)
    // back/forward between /c/ cards (hash-only changes are hashchange's)
    const pop = () => { if (location.pathname !== lastPath.current) route() }
    window.addEventListener('hashchange', route)
    window.addEventListener('popstate', pop)
    return () => {
      clearTimeout(cue); clearTimeout(checkin); clearTimeout(office)
      window.removeEventListener('hashchange', route); window.removeEventListener('popstate', pop)
    }
  }, [staged, route, ctrl, refreshMail])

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
    if (!card.s.some(Boolean)) {
      setNotice('It needs a stamp first: tap a dashed stamp square on the card.')
      later(3200, () => setNotice(''))
      ctrl.show('writing')
      return
    }
    setBusy(true)
    setDrawer(false)
    field.current?.blur()
    ctrl.show('writing')
    // the box opens while the post office looks the card over
    ctrl.doorTo = 1
    let sent = null
    try {
      sent = await api('cards', { body: {
        nonce: crypto.randomUUID(), day: card.d, to: card.t, from: card.f, message: card.m,
        stamps: card.s.filter(Boolean), parentId: typeof card.re === 'string' ? card.re : null, tz: tz(),
      } })
    } catch (e) {
      // refused: the card stays in your hands with a note. Unreachable: it goes out as an old-style link.
      if (e.code !== 'offline') {
        ctrl.doorTo = 0
        setBusy(false)
        setNotice(say(e.code))
        later(4500, () => setNotice(''))
        return
      }
    }
    const code = sent ? null : await encodeCard(card)
    later(350, () => { ctrl.flightTo = 1 })
    later(1850, () => {
      ctrl.doorTo = 0; ctrl.flagTo = 1
      const earned = sent ? (sync(sent.stamps), sent.earned) : forPosting(card)
      announce(earned)
      setPosted(sent
        ? { id: sent.id, link: `${location.origin}/c/${sent.id}`, earned }
        : { code, link: `${location.href.split('#')[0]}#c-${code}`, earned })
      setCopied(false)
      setBusy(false)
    })
  }
  ctrl.onMailbox = staged && mode === 'compose' && !going && (place === 'village' || station === 'desk') ? post : null
  ctrl.onCottage = staged && place === 'village' && !going ? () => enter() : null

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
    if (mode === 'receive') { history.replaceState(null, '', '/' + location.search); lastPath.current = '/' }
    const out = m.leave()
    await sleep(200)
    await veil('cold', 1, 520)
    await Promise.all([out, d.prepare()])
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
    if (mode === 'receive') { history.replaceState(null, '', '/' + location.search); lastPath.current = '/'; setMode('compose'); setCard((c) => ({ ...BLANK, d: c.d })) }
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
    if (mode === 'receive') { history.replaceState(null, '', '/' + location.search); lastPath.current = '/' }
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
    goCard(item)
  }
  // a stamp on the board: first the camera goes up to the board, then a tap lifts the stamp into an overlay
  const inspectStamp = (id) => {
    const m = ctrl.mailroom
    if (m?.focused !== 'registry') return lookAt('registry')
    setInspect({ index: BOOK.findIndex((s) => s.id === id), rect: m.frameRect(id) })
  }
  ctrl.onRoomAction = (kind, arg = {}) => {
    if (goingRef.current) return
    if (kind === 'focus') return setRoomFocus(arg.id)
    if (kind === 'leave') return leave()
    if (kind === 'music') {
      if (!hasMusic) { setNotice('The record player is waiting for its playlist.'); later(3200, () => setNotice('')); return }
      return toggleMusic().then((on) => ctrl.mailroom?.setPlaying(on))
    }
    if (kind === 'compose') return atDesk({ day: arg.day })
    if (kind === 'stamp') return inspectStamp(arg.id)
    if (kind === 'mail') return openMail(arg.day)
    if (kind === 'postbox') return atDesk()
    if (kind === 'open') {
      if (arg.id === 'registry') return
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
      if (e.key !== 'Escape' || inspect || editingRef.current || e.target.closest?.('textarea, input')) return
      if (drawer) setDrawer(false)
      else if (station === 'desk' && !ctrl.lifted) putDown()
      else if (station === 'room' && roomFocus) lookAt(null)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  const unpost = () => {
    if (posted?.id) api('cards?id=' + posted.id, { method: 'DELETE' }).catch(() => {})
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
    setCard((c) => ({ ...BLANK, d: c.d, t: c.f, f: c.t, re: c.id || 1 }))
    history.pushState(null, '', '/' + location.search)
    route()
  }

  const inRoom = place === 'mailroom' && station === 'room'
  const msg = notice
  const hint = staged && !going && !posted ? msg : null
  const mine = BOOK.filter((b) => b.got)
  const canStamp = drawer && staged && !going && !inRoom && mode === 'compose' && !posted

  if (DIRECTOR) window.__director = {
    ready: staged && !going,
    unwrap: (ids, from) => announce(ids, from),
    focus: (id) => { if (inRoom) lookAt(id) },
    outside: () => leave(), inside: () => enter(),
    desk: (d) => atDesk({ day: d }), room: () => putDown(),
    ring: () => ctrl.mailroom?.ring(), gulp: () => ctrl.mailroom?.gulp(),
    music: () => ctrl.onRoomAction('music'),
  }

  return (
    <div className={`app ${mode} at-${place} ${place === 'mailroom' ? `station-${station}` : ''} ${busy || posted ? 'posting' : ''}`}>
      <Stage ctrl={ctrl} paused={inRoom && !going} cardHidden={inRoom && !going} card={card} day={day} fontsReady={fontsReady}
        editing={editing} editable={mode === 'compose' && !posted}
        onField={startEditing} onStick={stick} onPeel={peel}>
        {place === 'mailroom' && station === 'desk' && !going && (
          <button className="back-btn" onClick={putDown} onPointerDown={(e) => e.stopPropagation()}
            aria-label={mode === 'receive' ? 'Put it in the pigeonhole' : 'Put the card down'}>←</button>
        )}

        {staged && !(portrait && place === 'mailroom' && station === 'desk') && (
          <div className="corner-btns">
            {(place === 'village' ? (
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
          </div>
        )}

        {inRoom && staged && !going && (roomFocus ? (
          <div className="dept-slip" key={roomFocus} onPointerDown={(e) => e.stopPropagation()}>
            <button className="x" onClick={() => lookAt(null)} aria-label="Step back">×</button>
            <p className="t">{AREAS[roomFocus].label}</p>
            {DEPT[roomFocus].line(mail.length) && <p className="l">{DEPT[roomFocus].line(mail.length)}</p>}
            {DEPT[roomFocus].cta && <button className="btn" onClick={() => ctrl.onRoomAction('open', { id: roomFocus })}>{DEPT[roomFocus].cta}</button>}
          </div>
        ) : (
          <nav className="dept-bar" aria-label="Departments" onPointerDown={(e) => e.stopPropagation()}>
            {Object.entries(AREAS).map(([id, a]) => <button key={id} onClick={() => lookAt(id)}>{a.label.replace('Royal ', '')}</button>)}
          </nav>
        ))}

        {/* the tall card hides the post box, so on a phone posting is a button */}
        {portrait && staged && !going && !posted && !editing && mode === 'compose' && (place === 'village' || station === 'desk') && (
          <button className="btn post-btn" onClick={post} disabled={busy} onPointerDown={(e) => e.stopPropagation()}>Post it</button>
        )}

        <textarea ref={field} className="ghost-input" aria-label={editing ? `Writing ${editing}` : 'Card text'}
          value={editing ? card[editing] : ''} onChange={onType} onKeyDown={onKey} onBlur={onBlur}
          autoComplete="off" spellCheck={false} />

        {mode === 'receive' ? (
          <div className="arrival">
            <button className="btn" onClick={replyBack}>Send one back</button>
          </div>
        ) : inRoom ? null : canStamp ? (
          <div className="dept-slip stamp-drawer" role="dialog" aria-label="Your stamps" onPointerDown={(e) => e.stopPropagation()}>
            <button className="x" onClick={() => setDrawer(false)} aria-label="Close">×</button>
            <p className="t">Your stamps</p>
            <div className="tray">
              {mine.map((b) => {
                const on = card.s.includes(b.id)
                return (
                  <button key={b.id} className="pick" disabled={on} onClick={() => stickOn(b.id)} aria-label={on ? `${b.name}, already on the card` : `Stick on ${b.name}`}>
                    <span className="art"><StampArt stamp={b} id={`pick-${b.id}`} /></span>
                    {on ? 'On the card' : b.short}
                  </button>
                )
              })}
            </div>
          </div>
        ) : posted ? (
          <div className="slip">
            <p className="done">{place === 'mailroom' ? 'Posted. It is in the red box.' : 'Posted. The flag is up.'}</p>
            <div className="link"><input readOnly value={posted.link} onFocus={(e) => e.target.select()} aria-label="Link to send" /><button className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button></div>
            <div className="row">
              <button className="btn quiet" onClick={() => goCard(posted)}>Open it as them</button>
              <button className="btn quiet" onClick={unpost}>Take it back out</button>
            </div>
          </div>
        ) : (
          hint && <p className="hint floating warn">{hint}</p>
        )}
      </Stage>
      {unwraps[0] && <Unwrap key={unwraps[0].key} stamps={unwraps[0].stamps} from={unwraps[0].from} board={ctrl.mailroom} onDone={unwrapped} />}
      {inspect && <Inspector start={inspect} rectFor={(id) => ctrl.mailroom?.frameRect(id)} onClose={() => setInspect(null)} />}
    </div>
  )
}
