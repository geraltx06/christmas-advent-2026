// The stamp book: a leather ring binder with clear sleeve pages, built as a CSS 3D layer
// that sits above the R3F scene. Leaves turn around a spiral wire coil (drag, swipe or tap a side),
// thumbnails jump between spreads, and tapping a stamp slides it out of its sleeve into
// the inspect view.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import StampArt from './StampArt'
import Inspector from './Inspector'
import { PAGES, PAGE_TITLES, SLOTS, collected, shownShort } from './stamps'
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

// The spiral wire, drawn once for the open book. Each loop leaves a hole on the left page,
// arcs over the gutter towards the light, and dives into the matching hole on the right.
function Coil({ L, coilRef }) {
  const { G, M, pitch, n, pad, holeX, H, ww, slant } = L
  const hx = G / 2 + holeX
  const w = hx * 2 + pitch * 2
  const x0 = w / 2
  const lift = ww * 2
  const loops = []
  for (let i = 0; i < n; i++) {
    const y = M + pad + i * pitch
    loops.push(`M${x0 - hx} ${y + slant}C${x0 - hx * 0.5} ${y + slant - lift} ${x0 + hx * 0.5} ${y - slant - lift} ${x0 + hx} ${y - slant}`)
  }
  const d = loops.join('')
  return (
    <svg ref={coilRef} className="coil" width={w} height={H} viewBox={`0 0 ${w} ${H}`} style={{ left: `calc(50% - ${x0}px)`, transformOrigin: `${x0 + hx}px 50%` }} aria-hidden="true">
      <defs>
        <linearGradient id="wire" x1="0" x2={w} y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2a1d08" />
          <stop offset={(x0 - hx * 0.82) / w} stopColor="#6b4c17" />
          <stop offset={(x0 - hx * 0.35) / w} stopColor="#d4a748" />
          <stop offset={(x0 - hx * 0.08) / w} stopColor="#fff0bf" />
          <stop offset={(x0 + hx * 0.25) / w} stopColor="#e0b458" />
          <stop offset={(x0 + hx * 0.7) / w} stopColor="#8f6420" />
          <stop offset="1" stopColor="#2a1d08" />
        </linearGradient>
        <filter id="wire-shadow" x="-20%" y="-5%" width="140%" height="110%">
          <feGaussianBlur stdDeviation={Math.max(1, ww * 0.45)} />
        </filter>
      </defs>
      {/* cast shadow on the paper, falling down and right, away from the light */}
      <path d={d} fill="none" stroke="rgba(30,15,0,.55)" strokeWidth={ww * 1.25} strokeLinecap="round" transform={`translate(${ww * 0.7} ${ww * 1.4})`} filter="url(#wire-shadow)" />
      {/* contact shadow where the wire meets the holes */}
      <path d={d} fill="none" stroke="rgba(20,10,0,.35)" strokeWidth={ww * 1.05} strokeLinecap="round" transform={`translate(${ww * 0.2} ${ww * 0.4})`} />
      {/* the wire: dark core, lit metal, then a hot specular line on top */}
      <path d={d} fill="none" stroke="#3a2a0c" strokeWidth={ww} strokeLinecap="round" />
      <path d={d} fill="none" stroke="url(#wire)" strokeWidth={ww * 0.74} strokeLinecap="round" transform={`translate(0 ${-ww * 0.08})`} />
      <path d={d} fill="none" stroke="rgba(255,250,228,.85)" strokeWidth={ww * 0.16} strokeLinecap="round" transform={`translate(${-ww * 0.05} ${-ww * 0.26})`} strokeDasharray={`0 ${hx * 0.55} ${hx * 0.7} ${hx * 3}`} />
      <path d={d} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth={ww * 0.12} strokeLinecap="round" transform={`translate(0 ${ww * 0.28})`} />
    </svg>
  )
}

function Slot({ slot, away, lifting }) {
  return (
    <div className={`slot ${slot.got ? 'has' : 'empty'}`} data-slot={slot.id}>
      {slot.got ? (
        <div className={`stamp ${away ? 'away' : ''} ${lifting ? 'lifting' : ''}`}>
          <StampArt stamp={slot} id={slot.id} />
        </div>
      ) : (
        <div className="ghost">
          <span className="q">?</span>
          <span className="cap">{shownShort(slot)}</span>
        </div>
      )}
      <div className="sleeve" />
    </div>
  )
}

function Page({ index, side, away, lifting }) {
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
}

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

export default function StampBook({ onClose }) {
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
  const coil = useRef()
  const castR = useRef()
  const castL = useRef()
  const floorL = useRef()
  const offs = useRef(new Float32Array(LEAVES))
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
    let raf, last = performance.now()
    const apply = () => {
      const { W, G } = Lref.current
      const a = ang.current
      const settled = Math.round(posRef.current)
      let cast = 0, castSide = null
      for (let i = 0; i < LEAVES; i++) {
        const el = leafEls.current[i]
        if (!el) continue
        const moving = Math.abs(a[i] - tgt.current[i]) > 0.3 || drag.current?.leaf === i
        // a sheet that is lifting off the pile passes over the coil (z 30), which then shows
        // through its holes; lying flat, it sits under the wire like the rest of the stack
        const lifted = moving && a[i] > 22 && a[i] < 158
        const z = (a[i] < 90 ? LEAVES - i : i) + (lifted ? 40 : moving ? 20 : 10)
        // the page block: sheets lower in the pile sit a hair lower and further out
        const depth = i === 0 ? 0 : a[i] < 90 ? i - settled : settled - 1 - i
        offs.current[i] += ((Math.max(0, depth) * 1.1) - offs.current[i]) * 0.2
        const o = offs.current[i]
        el.style.zIndex = z
        el.style.transform = `translate3d(${a[i] < 90 ? o : -o}px, ${o * 0.9}px, 0) perspective(${Math.round(W * 2.4)}px) rotateY(${-a[i]}deg)`
        const s = Math.sin((a[i] * Math.PI) / 180)
        el.style.setProperty('--shade', s.toFixed(3))
        el.style.setProperty('--lit', Math.max(0, Math.sin(((a[i] - 20) * Math.PI) / 140)).toFixed(3))
        el.style.setProperty('--gl', (a[i] / 180).toFixed(3))
        if (i > 0 && a[i] > 0.5 && a[i] < 179.5 && s > cast) { cast = s; castSide = a[i] < 90 ? 'r' : 'l' }
      }
      // a turning sheet throws a soft shadow onto the page it is leaving or landing on
      if (castR.current) castR.current.style.opacity = castSide === 'r' ? (cast * 0.9).toFixed(3) : 0
      if (castL.current) castL.current.style.opacity = castSide === 'l' ? (cast * 0.9).toFixed(3) : 0
      const open = clamp(a[0] / 180, 0, 1)
      const ease = open * open * (3 - 2 * open)
      if (book.current) book.current.style.transform = `translateX(${(-W / 4 - G / 4) * (1 - ease)}px)`
      if (floorL.current) floorL.current.style.opacity = ease.toFixed(3)
      if (coil.current) {
        const { holeX } = Lref.current
        const hx = G / 2 + holeX
        const closed = (hx * 0.35 + G * 0.1) / (2 * hx)
        coil.current.style.transform = `scaleX(${(closed + (1 - closed) * ease).toFixed(4)})`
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
      apply()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    // open the book shortly after it lands
    const t = setTimeout(() => go(1), reduced ? 0 : 650)
    return () => { cancelAnimationFrame(raf); clearTimeout(t); timers.current.forEach(clearTimeout) }
  }, [go])

  // ---------- inspecting ----------
  const openStamp = useCallback((id, el) => {
    const index = SLOTS.findIndex((s) => s.id === id)
    if (index < 0) return
    const stampEl = el.querySelector('.stamp, .ghost')
    const rect = stampEl.getBoundingClientRect()
    if (SLOTS[index].got && !reduced) {
      setLifting(id)
      setTimeout(() => { setLifting(null); setInspect({ index, rect, id }) }, 230)
    } else setInspect({ index, rect, id })
  }, [])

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
    // gloss follows the finger a little, like light sliding across the plastic
    const gx = clamp(e.clientX / window.innerWidth, 0, 1)
    book.current?.style.setProperty('--gx', gx.toFixed(3))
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
    const key = (e) => {
      if (inspect) return
      if (e.key === 'ArrowRight') go(pos + 1)
      if (e.key === 'ArrowLeft') go(pos - 1)
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [pos, inspect, go, onClose])

  // gyro sheen where the browser gives it without asking (Android); iOS falls back to touch
  useEffect(() => {
    const on = (e) => { if (e.gamma != null) book.current?.style.setProperty('--gx', clamp(0.5 + e.gamma / 60, 0, 1).toFixed(3)) }
    window.addEventListener('deviceorientation', on)
    return () => window.removeEventListener('deviceorientation', on)
  }, [])

  const cycleLeather = () => {
    const next = LEATHER_KEYS[(LEATHER_KEYS.indexOf(leatherKey) + 1) % LEATHER_KEYS.length]
    setLeatherKey(next)
    localStorage.setItem('album-leather', next)
  }

  const vars = {
    '--mask-pl': holeMask(L.P, L.PH, 'left', 0, L), '--mask-pr': holeMask(L.P, L.PH, 'right', 0, L),
    '--mask-cl': holeMask(L.W / 2 - L.G / 2, L.H, 'left', L.M, L), '--mask-cr': holeMask(L.W / 2 - L.G / 2, L.H, 'right', L.M, L),
    '--t': `${Math.max(5, L.W * 0.016)}px`,
    '--ww': `${L.ww}px`, '--slant': `${L.slant}px`, '--pitch': `${L.pitch}px`, '--pad': `${L.pad}px`, '--n': L.n, '--hole-x': `${L.holeX}px`,
    '--W': `${L.W}px`, '--H': `${L.H}px`, '--P': `${L.P}px`, '--PH': `${L.PH}px`, '--M': `${L.M}px`, '--G': `${L.G}px`,
    '--leather': leather.base, '--leather-edge': leather.edge, '--stitch': leather.stitch,
    '--leather-tex': `url(${tex.leather})`, '--paper-tex': `url(${tex.paper})`,
  }
  const pageAt = (i) => i < PAGES.length ? i : null
  const awayId = inspect ? inspect.id : null

  return (
    <div className="album" style={vars}>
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

          {Array.from({ length: LEAVES }, (_, i) => (
            <div key={i} className={`leaf ${i === 0 ? 'cover' : 'sheet'}`} ref={(el) => (leafEls.current[i] = el)}>
              {i === 0 && <>
                {/* the board's own edges, so the cover reads as a thick leather slab while it turns */}
                <div className="edge e-out" /><div className="edge e-top" /><div className="edge e-bot" />
              </>}
              <div className="face front">
                {i === 0 ? <CoverFront count={count} /> : pageAt(2 * (i - 1)) != null && <Page index={2 * (i - 1)} side="front" away={awayId} lifting={lifting} />}
                <div className="shade" />
                <div className="stubs left" />
              </div>
              <div className="face back">
                {i === 0 ? <InsideFront count={count} /> : pageAt(2 * (i - 1) + 1) != null ? <Page index={2 * (i - 1) + 1} side="back" away={awayId} lifting={lifting} /> : <div className="page back blankpage"><Holes side="right" /></div>}
                <div className="shade" />
                <div className="stubs right" />
              </div>
            </div>
          ))}

          <Coil L={L} coilRef={coil} />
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
