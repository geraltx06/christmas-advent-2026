// The stamp book: a leather ring binder with clear sleeve pages, built as a CSS 3D layer
// that sits above the R3F scene. Leaves turn around a spiral wire coil (drag, swipe or tap a side),
// thumbnails jump between spreads, and tapping a stamp slides it out of its sleeve into
// the inspect view. It is built ahead of time and kept, hidden, while `open` is false, so opening
// it never pays for building it.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import StampArt from './StampArt'
import Inspector from './Inspector'
import { PAGES, PAGE_TITLES, PER_PAGE, SLOTS, collected, shownShort } from './stamps'
import { textures } from './textures'
import './album.css'

const SHEETS = Math.ceil(PAGES.length / 2)
const LEAVES = 1 + SHEETS // the front cover turns like a leaf too
const PAGE_ASPECT = 0.645 // width / height of one sleeve page
const LEATHERS = {
  red: { base: '#6f121c', edge: '#3e070d', stitch: 'rgba(238, 214, 168, .62)', name: 'Christmas red' },
  holly: { base: '#2c4a37', edge: '#17291e', stitch: 'rgba(236, 220, 180, .55)', name: 'Holly green' },
  midnight: { base: '#1f2b47', edge: '#141c30', stitch: 'rgba(214, 224, 255, .45)', name: 'Midnight' },
  rose: { base: '#e3a3ae', edge: '#c9828e', stitch: 'rgba(255, 255, 255, .7)', name: 'Rose' },
}
const LEATHER_KEYS = Object.keys(LEATHERS)

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Real punched holes: an SVG mask that cuts one small oval per coil loop, so whatever is behind
// a page (the wire, while the page turns over it) shows through. `slant` follows the wire.
function holeMask(w, h, side, top, { pitch, n, pad, holeX, ww, slant }) {
  const rx = ww * 1.05, ry = ww * 0.9
  const cx = side === 'left' ? holeX : w - holeX
  const dy = side === 'left' ? -slant : slant
  let d = `M0 0H${w}V${h}H0Z`
  for (let i = 0; i < n; i++) {
    const cy = top + pad + i * pitch + dy
    d += `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path fill-rule="evenodd" d="${d}"/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

function useLayout() {
  const measure = () => {
    const vw = window.innerWidth, vh = window.innerHeight
    const availH = vh - (vw < 700 ? 190 : 210)
    let W = Math.min(vw - (vw < 700 ? 14 : 48), 1000)
    const size = (W) => {
      const M = W * 0.03, G = W * 0.05
      const P = (W - 2 * M - G) / 2
      const PH = P / PAGE_ASPECT
      // spiral coil: one loop every `pitch` px, centred down the page
      const pitch = Math.max(12, P * 0.088)
      const ww = Math.max(2.4, P * 0.014) // wire thickness
      const slant = ww * 0.7
      const n = Math.floor((PH - pitch * 1.6) / pitch) + 1
      const pad = (PH - (n - 1) * pitch) / 2
      const holeX = P * 0.045
      return { W, M, G, P, PH, H: PH + 2 * M, pitch, n, pad, holeX, ww, slant }
    }
    let L = size(W)
    if (L.H > availH) L = size(W * (availH / L.H))
    return L
  }
  const [L, set] = useState(measure)
  useEffect(() => {
    const on = () => set(measure())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return L
}

// a column of punched holes, one under each loop of the coil
function Holes({ side }) {
  return <div className={`holes ${side}`} />
}

// The spiral wire. Each loop is a real circle of radius R around the binding axis (the same
// axis the leaves rotate about), projected with the same perspective as the leaves, so every
// hole rides exactly on its loop. While a leaf turns, each loop is split at that leaf's hole:
// the arc on the side the leaf leans towards is under it, the rest is on top.
function Coil({ L, under, over, shade }) {
  const { W, H, ww, G, holeX } = L
  const R = G / 2 + holeX
  const half = R + ww * 4 // only the gutter strip is painted, not the whole spread
  const box = { width: half * 2, height: H, viewBox: `${W / 2 - half} 0 ${half * 2} ${H}` }
  const style = { left: `calc(50% - ${half}px)` }
  const persp = Math.round(W * 2.4)
  const shadowD = useMemo(() => [arcPath(L, persp, 0, 90), arcPath(L, persp, 90, 180)], [L, persp])
  const g = (id, stops) => (
    <linearGradient id={id} x1={W / 2 - R} x2={W / 2 + R} y1="0" y2="0" gradientUnits="userSpaceOnUse">
      {stops.map(([o, c, a = 1]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a} />)}
    </linearGradient>
  )
  const wire = (defs) => (
    <svg className="coil" style={style} {...box} aria-hidden="true">
      {defs && (
        <defs>
          {g('wire', [[0, '#3a2a0c'], [0.12, '#7a5719'], [0.35, '#d9ad52'], [0.5, '#fbe7ae'], [0.62, '#e2b75c'], [0.85, '#8f6420'], [1, '#3a2a0c']])}
          {g('spec', [[0, '#fff', 0], [0.3, '#fff', 0], [0.44, '#fffbe8', 0.95], [0.56, '#fff', 0.5], [0.7, '#fff', 0], [1, '#fff', 0]])}
        </defs>
      )}
      <path data-k="core" fill="none" stroke="#3a2a0c" strokeWidth={ww} strokeLinecap="round" strokeLinejoin="round" />
      <path data-k="body" fill="none" stroke="url(#wire)" strokeWidth={ww * 0.72} strokeLinecap="round" strokeLinejoin="round" transform={`translate(0 ${-ww * 0.08})`} />
      <path data-k="spec" fill="none" stroke="url(#spec)" strokeWidth={ww * 0.2} strokeLinecap="round" strokeLinejoin="round" transform={`translate(0 ${-ww * 0.24})`} />
    </svg>
  )
  // the wire's shadow never changes shape, only how strongly it shows: each side is its own
  // layer, blurred once, then faded by the compositor
  const shadow = (d) => (
    <div className="coil-shadow">
      <svg className="coil" style={style} {...box} aria-hidden="true">
        <defs><filter id={`ws-${d.length}`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation={Math.max(1, ww * 0.5)} /></filter></defs>
        <path d={d} fill="none" stroke="rgba(30,15,0,.5)" strokeWidth={ww * 1.2} strokeLinecap="round" strokeLinejoin="round" filter={`url(#ws-${d.length})`} transform={`translate(${ww * 0.8} ${ww * 1.5})`} />
      </svg>
    </div>
  )
  return (<>
    <div ref={shade} className="coil-layer shadow">{shadow(shadowD[0])}{shadow(shadowD[1])}</div>
    <div ref={under} className="coil-layer under">{wire(true)}</div>
    <div ref={over} className="coil-layer over">{wire(false)}</div>
  </>)
}

const DEG = Math.PI / 180
function arcPath(L, persp, from, to) {
  if (to - from < 0.01) return ''
  const { W, H, M, pad, pitch, n, slant, G, holeX } = L
  const R = G / 2 + holeX
  const steps = Math.max(2, Math.ceil((to - from) / 10))
  let d = ''
  for (let i = 0; i < n; i++) {
    const yi = M + pad + i * pitch
    for (let k = 0; k <= steps; k++) {
      const f = (from + ((to - from) * k) / steps) * DEG
      const x = R * Math.cos(f), z = R * Math.sin(f), y = yi - slant * Math.cos(f)
      const sc = persp / (persp - z)
      d += `${k ? 'L' : 'M'}${(W / 2 + x * sc).toFixed(2)} ${(H / 2 + (y - H / 2) * sc).toFixed(2)}`
    }
  }
  return d
}
function setPaths(layer, d) {
  layer?.querySelectorAll('path[data-k]').forEach((p) => { if (p.getAttribute('d') !== d) p.setAttribute('d', d) })
}

function Slot({ slot, away, lifting }) {
  return (
    <div className={`slot ${slot.got ? 'has' : 'empty'}`} data-slot={slot.id}>
      {slot.got ? (
        <div className={`stamp ${away ? 'away' : ''} ${lifting ? 'lifting' : ''}`}>
          <StampArt stamp={slot} id={slot.id} />
        </div>
      ) : (
        <div className="stamp-ghost">
          <span className="q">?</span>
          <span className="cap">{shownShort(slot)}</span>
        </div>
      )}
      <div className="sleeve" />
    </div>
  )
}

const Page = memo(function Page({ index, side, away, lifting }) {
  const slots = PAGES[index] || []
  return (
    <div className={`page ${side}`}>
      <Holes side={side === 'front' ? 'left' : 'right'} />
      <div className="page-head"><span>{PAGE_TITLES[index]}</span></div>
      <div className="grid">
        {slots.map((s) => <Slot key={s.id} slot={s} away={away === s.id} lifting={lifting === s.id} />)}
      </div>
      <div className="page-num">{index + 1}</div>
    </div>
  )
})

function CoverFront({ count }) {
  return (
    <div className="leather cover-front">
      <div className="stitch" />
      <Holes side="left" />
      <div className="foil">
        <span className="script">Twelve Days</span>
        <span className="caps">S T A M P &nbsp; B O O K</span>
      </div>
      <div className="strap"><i /></div>
      <div className="spine-shade" />
    </div>
  )
}

function InsideFront({ count }) {
  return (
    <div className="leather inside inside-front">
      <div className="stitch" />
      <Holes side="right" />
      <div className="title-card">
        <span className="hearts">♥ TWELVE DAYS ♥</span>
        <span className="big">STAMPS</span>
        <span className="sub">{count} of {SLOTS.length} collected</span>
        <span className="no">No. 0001</span>
      </div>
      <div className="pocket leather"><div className="stitch" /></div>
    </div>
  )
}

function InsideBack() {
  return (
    <div className="leather inside inside-back">
      <div className="stitch" />
      <Holes side="left" />
      <div className="tab" />
    </div>
  )
}

function Thumb({ n, active, onClick, leather }) {
  if (n === 0) {
    return (
      <button className={`thumb cover ${active ? 'on' : ''}`} onClick={onClick} aria-label="Closed book"
        style={{ background: leather.base }}><span>12</span></button>
    )
  }
  const left = n === 1 ? null : PAGES[2 * (n - 1) - 1]
  const right = PAGES[2 * (n - 1)]
  const mini = (slots, key) => (
    <div className="mini" key={key}>
      {slots ? slots.map((s) => <i key={s.id} style={s.got ? { background: s.ink } : null} />) : null}
    </div>
  )
  return (
    <button className={`thumb ${active ? 'on' : ''}`} onClick={onClick} aria-label={`Spread ${n}`} style={{ background: leather.base }}>
      {left ? mini(left, 'l') : <div className="mini blank" />}
      {right ? mini(right, 'r') : <div className="mini blank" />}
    </button>
  )
}

// Fetch and decode every image the book shows, so opening it never waits on the network or a decode.
export function warmAlbum() {
  const urls = [...Object.values(textures()), ...SLOTS.flatMap((s) => [s.face, s.art]).filter(Boolean)]
  for (const src of new Set(urls)) { const img = new Image(); img.src = src; img.decode().catch(() => {}) }
}

export default function StampBook({ open = true, onClose, focus = null }) {
  const L = useLayout()
  const tex = useMemo(textures, [])
  const count = useMemo(collected, [])
  const [leatherKey, setLeatherKey] = useState(() => {
    const q = new URLSearchParams(location.search).get('leather')
    return LEATHERS[q] ? q : (LEATHERS[localStorage.getItem('album-leather')] ? localStorage.getItem('album-leather') : 'red')
  })
  const leather = LEATHERS[leatherKey]
  const [pos, setPos] = useState(0) // leaves turned: 0 closed, LEAVES = last spread
  const posRef = useRef(0)
  const [inspect, setInspect] = useState(null) // { index, rect }
  const [lifting, setLifting] = useState(null)

  const book = useRef()
  const coilU = useRef()
  const coilO = useRef()
  const coilS = useRef()
  const coilKey = useRef('')
  const leafState = useRef([])
  const written = useRef({ tx: null, floor: null, shR: null, shL: null, castR: null, castL: null })
  const dirty = useRef(true)
  const castR = useRef()
  const castL = useRef()
  const floorL = useRef()
  const leafEls = useRef([])
  const ang = useRef(new Float32Array(LEAVES))
  const vel = useRef(new Float32Array(LEAVES))
  const tgt = useRef(new Float32Array(LEAVES))
  const drag = useRef(null)
  const timers = useRef([])
  const Lref = useRef(L)
  Lref.current = L

  // ---------- turning leaves ----------
  const go = useCallback((n) => {
    n = clamp(n, 0, LEAVES)
    timers.current.forEach(clearTimeout)
    timers.current = []
    const changes = []
    for (let i = 0; i < LEAVES; i++) {
      const want = i < n ? 180 : 0
      if (tgt.current[i] !== want) changes.push([i, want])
    }
    if (changes.length && changes[0][1] === 0) changes.reverse()
    changes.forEach(([i, want], k) => {
      if (k === 0) tgt.current[i] = want
      else timers.current.push(setTimeout(() => { tgt.current[i] = want }, k * 110))
    })
    setPos(n)
    posRef.current = n
  }, [])

  useEffect(() => {
    if (!open) return
    let raf, last = performance.now()
    const apply = () => {
      const { W, G } = Lref.current
      const a = ang.current
      let cast = 0, castSide = null
      let low = 0, high = 180 // the coil arcs [0,low] and [high,180] are under turning leaves
      let shR = 1, shL = 1 // the wire's shadow on the right / left page, faded with the turn
      const persp = Math.round(W * 2.4)
      for (let i = 0; i < LEAVES; i++) {
        const el = leafEls.current[i]
        if (!el) continue
        const moving = Math.abs(a[i] - tgt.current[i]) > 0.3 || drag.current?.leaf === i
        const z = (a[i] < 90 ? LEAVES - i : i) + (moving ? 40 : 10)
        if (moving && a[i] > 0.01 && a[i] < 179.99) {
          if (a[i] < 90) low = Math.max(low, a[i]); else high = Math.min(high, a[i])
          const th = a[i], ramp = (x) => clamp(x, 0, 1)
          // the shadow lifts off with a rising page, returns on the page beneath once the leaf clears
          // the gutter, and settles onto a landing page as it comes down
          shR = Math.min(shR, th < 20 ? 1 - th / 20 : th < 60 ? 0 : ramp((th - 60) / 50))
          shL = Math.min(shL, th > 160 ? (th - 160) / 20 : th > 120 ? 0 : ramp((120 - th) / 50))
        }
        const st = leafState.current[i] || (leafState.current[i] = { z: -1, a: -1, shades: el.querySelectorAll('.shade'), lits: el.querySelectorAll('.lit') })
        if (st.z !== z) { el.style.zIndex = z; st.z = z }
        const s = Math.sin((a[i] * Math.PI) / 180)
        if (st.a !== a[i]) {
          st.a = a[i]
          el.style.transform = `perspective(${persp}px) rotateY(${-a[i]}deg)`
          // opacity only: compositor work, no style recalculation of the page underneath
          const sh = s.toFixed(3), li = (Math.max(0, Math.sin(((a[i] - 20) * Math.PI) / 140)) * 0.55).toFixed(3)
          st.shades.forEach((n) => { n.style.opacity = sh })
          st.lits.forEach((n) => { n.style.opacity = li })
        }
        if (i > 0 && a[i] > 0.5 && a[i] < 179.5 && s > cast) { cast = s; castSide = a[i] < 90 ? 'r' : 'l' }
      }
      // a turning sheet throws a soft shadow onto the page it is leaving or landing on
      const lv = written.current
      const put = (key, el, prop, v) => { if (el && lv[key] !== v) { el.style[prop] = v; lv[key] = v } }
      put('castR', castR.current, 'opacity', castSide === 'r' ? (cast * 0.9).toFixed(3) : '0')
      put('castL', castL.current, 'opacity', castSide === 'l' ? (cast * 0.9).toFixed(3) : '0')
      const open = clamp(a[0] / 180, 0, 1)
      const ease = open * open * (3 - 2 * open)
      put('tx', book.current, 'transform', `translateX(${((-W / 4 - G / 4) * (1 - ease)).toFixed(2)}px)`)
      put('floor', floorL.current, 'opacity', ease.toFixed(3))
      const key = `${low.toFixed(2)}|${high.toFixed(2)}|${W}`
      put('shR', coilS.current?.children[0], 'opacity', shR.toFixed(3))
      put('shL', coilS.current?.children[1], 'opacity', shL.toFixed(3))
      if (key !== coilKey.current) {
        coilKey.current = key
        const L = Lref.current
        const under = arcPath(L, persp, 0, low) + arcPath(L, persp, high, 180)
        const overD = arcPath(L, persp, low, high)
        setPaths(coilU.current, under)
        setPaths(coilO.current, overD)
      }
    }
    const tick = (now) => {
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      const a = ang.current, v = vel.current, t = tgt.current
      for (let i = 0; i < LEAVES; i++) {
        if (drag.current?.leaf === i) continue
        if (reduced) { a[i] = t[i]; v[i] = 0; continue }
        // critically damped: the sheet glides down and settles without bouncing
        const k = 90, c = 2 * Math.sqrt(k)
        const before = t[i] - a[i]
        v[i] += (k * (t[i] - a[i]) - c * v[i]) * dt
        a[i] += v[i] * dt
        if (before !== 0 && Math.sign(t[i] - a[i]) !== Math.sign(before)) { a[i] = t[i]; v[i] = 0 }
        if (Math.abs(t[i] - a[i]) < 0.05 && Math.abs(v[i]) < 1) { a[i] = t[i]; v[i] = 0 }
        a[i] = clamp(a[i], 0, 180)
      }
      // nothing moving and nothing changed: leave the DOM alone this frame
      let busy = dirty.current || !!drag.current
      for (let i = 0; i < LEAVES && !busy; i++) busy = a[i] !== t[i] || v[i] !== 0
      if (busy) { apply(); dirty.current = false }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    // open the book shortly after it lands; asked for a stamp, turn to its page and hold it up
    const at = focus ? SLOTS.findIndex((s) => s.id === focus) : -1
    const page = at < 0 ? 0 : (at / PER_PAGE) | 0
    const spread = at < 0 ? 1 : Math.floor((page + 1) / 2) + 1
    const t = setTimeout(() => go(spread), reduced ? 0 : 650)
    const t2 = at < 0 ? 0 : setTimeout(() => {
      const el = book.current?.querySelector(`[data-slot="${focus}"]`)
      if (el) openStampRef.current?.(focus, el)
    }, reduced ? 50 : 650 + spread * 110 + 900)
    return () => {
      cancelAnimationFrame(raf); clearTimeout(t); clearTimeout(t2); timers.current.forEach(clearTimeout)
      // put it away shut, so it is ready to land closed next time
      ang.current.fill(0); vel.current.fill(0); tgt.current.fill(0)
      drag.current = null; posRef.current = 0
      apply()
      setPos(0); setInspect(null); setLifting(null)
    }
  }, [go, open, focus])

  // ---------- inspecting ----------
  const openStamp = useCallback((id, el) => {
    const index = SLOTS.findIndex((s) => s.id === id)
    if (index < 0) return
    const stampEl = el.querySelector('.stamp, .stamp-ghost')
    const rect = stampEl.getBoundingClientRect()
    if (SLOTS[index].got && !reduced) {
      setLifting(id)
      setTimeout(() => { setLifting(null); setInspect({ index, rect, id }) }, 230)
    } else setInspect({ index, rect, id })
  }, [])

  const openStampRef = useRef()
  openStampRef.current = openStamp

  const rectFor = (id) => {
    const el = book.current?.querySelector(`[data-slot="${id}"] .stamp, [data-slot="${id}"] .ghost`)
    if (!el) return null
    const r = el.getBoundingClientRect()
    // only if that page is the one lying open
    const page = SLOTS.findIndex((s) => s.id === id) / 6 | 0
    const visible = pos >= 1 && (page === 2 * (pos - 1) || page === 2 * (pos - 1) - 1)
    return visible ? r : null
  }

  // ---------- pointer ----------
  const onDown = (e) => {
    if (e.button > 0 || inspect) return
    const r = book.current.getBoundingClientRect()
    const spine = r.left + Lref.current.W / 2
    drag.current = { x0: e.clientX, y0: e.clientY, x: e.clientX, t: performance.now(), v: 0, side: e.clientX > spine ? 'r' : 'l', moved: false, leaf: null, target: e.target, id: e.pointerId }
    book.current.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0
    if (!d.moved) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return
      d.moved = true
      if (d.side === 'r' && pos < LEAVES) { d.leaf = pos; d.base = 0 }
      else if (d.side === 'l' && pos > 0) { d.leaf = pos - 1; d.base = 180 }
      if (pos === 0 && d.side === 'l') { d.leaf = 0; d.base = 0 }
    }
    if (d.leaf == null) return
    const now = performance.now()
    d.v = (e.clientX - d.x) / Math.max(8, now - d.t)
    d.x = e.clientX; d.t = now
    const span = Lref.current.P * 1.15
    ang.current[d.leaf] = clamp(d.base - (dx / span) * 180, 0, 180)
  }
  const onUp = (e) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (d.moved && d.leaf != null) {
      const a = ang.current[d.leaf]
      let flip = a > 90
      if (d.v < -0.35) flip = true
      if (d.v > 0.35) flip = false
      vel.current[d.leaf] = clamp(-d.v * 300, -400, 400)
      go(flip ? d.leaf + 1 : d.leaf)
      return
    }
    if (d.moved) return
    const slot = d.target.closest?.('[data-slot]')
    if (slot && pos > 0) return openStamp(slot.dataset.slot, slot)
    if (pos === 0) return go(1)
    if (d.target.closest?.('.title-card')) return
    go(d.side === 'r' ? pos + 1 : pos - 1)
  }

  useEffect(() => {
    if (!open) return
    const key = (e) => {
      if (inspect) return
      if (e.key === 'ArrowRight') go(pos + 1)
      if (e.key === 'ArrowLeft') go(pos - 1)
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [pos, inspect, go, onClose, open])


  const cycleLeather = () => {
    const next = LEATHER_KEYS[(LEATHER_KEYS.indexOf(leatherKey) + 1) % LEATHER_KEYS.length]
    setLeatherKey(next)
    localStorage.setItem('album-leather', next)
  }

  const masks = useMemo(() => ({
    '--mask-pl': holeMask(L.P, L.PH, 'left', 0, L), '--mask-pr': holeMask(L.P, L.PH, 'right', 0, L),
    '--mask-cl': holeMask(L.W / 2 - L.G / 2, L.H, 'left', L.M, L), '--mask-cr': holeMask(L.W / 2 - L.G / 2, L.H, 'right', L.M, L),
  }), [L])
  useEffect(() => { dirty.current = true; coilKey.current = '' }, [L])
  const vars = {
    ...masks,
    '--t': `${Math.max(5, L.W * 0.016)}px`,
    '--ww': `${L.ww}px`, '--slant': `${L.slant}px`, '--pitch': `${L.pitch}px`, '--pad': `${L.pad}px`, '--n': L.n, '--hole-x': `${L.holeX}px`,
    '--W': `${L.W}px`, '--H': `${L.H}px`, '--P': `${L.P}px`, '--PH': `${L.PH}px`, '--M': `${L.M}px`, '--G': `${L.G}px`,
    '--leather': leather.base, '--leather-edge': leather.edge, '--stitch': leather.stitch,
    '--leather-tex': `url(${tex.leather})`, '--paper-tex': `url(${tex.paper})`,
  }
  const awayId = inspect ? inspect.id : null
  const onPage = (id, page) => (id && PAGES[page]?.some((s) => s.id === id) ? id : null)
  const pageAt = (i) => i < PAGES.length ? i : null
  // the leaves and coil don't depend on which spread is open, so turning a page (which only
  // updates `pos` for the thumbnails) doesn't re-render a single page or stamp
  const leaves = useMemo(() => (
    Array.from({ length: LEAVES }, (_, i) => (
            <div key={i} className={`leaf ${i === 0 ? 'cover' : 'sheet'}`} ref={(el) => (leafEls.current[i] = el)}>
              {i === 0 && <>
                {/* the board's own edges, so the cover reads as a thick leather slab while it turns */}
                <div className="edge e-out" /><div className="edge e-top" /><div className="edge e-bot" />
              </>}
              <div className="face front">
                {i === 0 ? <CoverFront count={count} /> : pageAt(2 * (i - 1)) != null && <Page index={2 * (i - 1)} side="front" away={onPage(awayId, 2 * (i - 1))} lifting={onPage(lifting, 2 * (i - 1))} />}
                <div className="shade" /><div className="lit" />
              </div>
              <div className="face back">
                {i === 0 ? <InsideFront count={count} /> : pageAt(2 * (i - 1) + 1) != null ? <Page index={2 * (i - 1) + 1} side="back" away={onPage(awayId, 2 * (i - 1) + 1)} lifting={onPage(lifting, 2 * (i - 1) + 1)} /> : <div className="page back blankpage"><Holes side="right" /></div>}
                <div className="shade" /><div className="lit" />
              </div>
            </div>
          ))
  ), [awayId, lifting, count])
  const coilEl = useMemo(() => <Coil L={L} under={coilU} over={coilO} shade={coilS} />, [L])

  return (
    <div className={`album ${open ? 'open' : 'shut'}`} style={vars} aria-hidden={!open}>
      <div className="album-top">
        <button className="round" onClick={onClose} aria-label="Close the stamp book">
          <svg viewBox="0 0 24 24" width="22" height="22"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div className="album-title">
          <span className="t">S T A M P S</span>
          <span className="s">{count} of {SLOTS.length} collected</span>
        </div>
        <button className="round" onClick={cycleLeather} aria-label={`Leather: ${leather.name}. Tap to try another colour`} title={leather.name}>
          <span className="swatch" style={{ background: leather.base }} />
        </button>
      </div>

      <div className="album-stage">
        <div className="book" ref={book} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="floor right" />
          <div className="floor left" ref={floorL} />
          <div className="base-right"><InsideBack /></div>
          <div className="cast right" ref={castR} />
          <div className="cast left" ref={castL} />

          {leaves}

          {coilEl}
        </div>
        {pos === 0 && <p className="album-hint">Tap the book to open it</p>}
      </div>

      <div className="thumbs">
        {Array.from({ length: LEAVES + 1 }, (_, n) => (
          <Thumb key={n} n={n} active={pos === n} onClick={() => go(n)} leather={leather} />
        ))}
      </div>

      {inspect && (
        <Inspector start={inspect} rectFor={rectFor} onClose={() => setInspect(null)}
          onFocus={(id) => setInspect((s) => (s && s.id !== id ? { ...s, id } : s))} />
      )}
    </div>
  )
}
