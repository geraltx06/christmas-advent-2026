// Inspect view: the tapped stamp flies out of its sleeve to the middle of the screen, with
// its neighbours peeking either side and a little paper note underneath. Swipe sideways for
// the next stamp, swipe down or tap outside to tuck it back into the book.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import StampArt from './StampArt'
import { SLOTS, shownName, shownShort } from './stamps'

const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const EASE = 'cubic-bezier(.2,.8,.2,1)'
const clampN = (v, a, b) => Math.min(b, Math.max(a, v))

function useSize() {
  const get = () => {
    const vw = window.innerWidth, vh = window.innerHeight
    const S = Math.round(Math.min(vw * 0.58, 290, (vh - 400) * 0.8))
    return { S, step: S * 1.12, vw, vh }
  }
  const [s, set] = useState(get)
  useEffect(() => {
    const on = () => set(get())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return s
}

function Big({ slot }) {
  if (slot.got) return <StampArt stamp={slot} id={`big-${slot.id}`} />
  return (
    <div className="ghost-big">
      <span className="q">?</span>
      <span className="cap">{shownShort(slot)}</span>
    </div>
  )
}

function Note({ slot, n }) {
  const g = slot.got
  const inSet = SLOTS.filter((s) => s.set === slot.set)
  const k = inSet.indexOf(slot) + 1
  return (
    <div className="tag" key={slot.id}>
      <div className="tag-head">
        <span>{slot.set.toUpperCase()}</span>
        <span>{k} / {inSet.length}</span>
      </div>
      <h3>{shownName(slot)}</h3>
      {g ? <p className="hand">{slot.note}</p> : <p className="hand muted">Not in your book yet. {slot.hint}</p>}
      {g && slot.artist && (
        <p className="artist"><span>Designed by</span> {slot.artist}{slot.artistNote && <em>{slot.artistNote}</em>}</p>
      )}
      <div className="fields">
        <div><span>COLLECTED</span><b>{g ? g.date : '—'}</b></div>
        <div><span>FROM</span><b>{g ? g.from : '—'}</b></div>
        <div><span>NO.</span><b>{g ? g.serial : '—'}</b></div>
      </div>
      <p className="how"><span>HOW</span> {g || !slot.secret ? slot.how : 'That is the secret.'}</p>
    </div>
  )
}

export default function Inspector({ start, rectFor, onClose, onFocus }) {
  const { S, step } = useSize()
  const [idx, setIdx] = useState(start.index)
  const [closing, setClosing] = useState(false)
  const root = useRef()
  const track = useRef()
  const lift = useRef()
  const tilt = useRef()
  const drag = useRef(null)
  const pointer = useRef([0, 0])
  const tiltRaf = useRef(0)
  const tiltBox = useRef(null)

  // fly in from the sleeve
  useLayoutEffect(() => {
    const el = lift.current
    if (!el || reduced) return
    const to = el.getBoundingClientRect()
    const r = start.rect
    const sx = r.width / to.width
    el.style.transition = 'none'
    el.style.transform = `translate(${r.left - to.left}px, ${r.top - to.top}px) scale(${sx})`
    el.getBoundingClientRect()
    requestAnimationFrame(() => {
      el.style.transition = `transform .6s ${EASE}`
      el.style.transform = 'none'
    })
  }, [])

  useEffect(() => { onFocus?.(SLOTS[idx].id); tiltBox.current = null }, [idx])
  useEffect(() => () => cancelAnimationFrame(tiltRaf.current), [])

  const close = () => {
    if (closing) return
    setClosing(true)
    const id = SLOTS[idx].id
    const r = rectFor(id)
    const el = root.current?.querySelector('.card.main .lift')
    if (el && r && !reduced) {
      const now = el.getBoundingClientRect()
      el.style.transition = `transform .5s ${EASE}`
      el.style.transform = `translate(${r.left - now.left}px, ${r.top - now.top}px) scale(${r.width / now.width})`
    }
    setTimeout(onClose, reduced ? 0 : 480)
  }

  const goTo = (i) => setIdx(Math.max(0, Math.min(SLOTS.length - 1, i)))

  useEffect(() => {
    const key = (e) => {
      if (e.key === 'ArrowRight') goTo(idx + 1)
      if (e.key === 'ArrowLeft') goTo(idx - 1)
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const setDx = (dx, dy, anim) => {
    const t = track.current
    t.style.transition = anim ? `transform .45s ${EASE}` : 'none'
    t.style.transform = `translate(${dx}px, ${Math.max(0, dy)}px)`
  }
  const onDown = (e) => {
    if (closing || e.button > 0) return
    drag.current = { x0: e.clientX, y0: e.clientY, x: e.clientX, t: performance.now(), v: 0, moved: false, axis: null, target: e.target, id: e.pointerId }
    root.current.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e) => {
    // gentle tilt toward the pointer, so the print and the sheen catch the light
    // (one write per frame, transforms only; the card's box is measured once, not on every move)
    if (tilt.current && !drag.current) {
      pointer.current = [e.clientX, e.clientY]
      if (!tiltRaf.current) tiltRaf.current = requestAnimationFrame(() => {
        tiltRaf.current = 0
        const el = tilt.current
        if (!el) return
        if (!tiltBox.current || tiltBox.current.idx !== idx) { const r = el.getBoundingClientRect(); tiltBox.current = { idx, cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height } }
        const b = tiltBox.current
        const x = clampN((pointer.current[0] - b.cx) / b.w, -0.8, 0.8), y = clampN((pointer.current[1] - b.cy) / b.h, -0.8, 0.8)
        el.style.transform = `perspective(900px) rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg)`
        const sh = el.querySelector('.sheen i')
        if (sh) sh.style.transform = `translateX(${(x * 40).toFixed(1)}%)`
      })
    }
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0
    if (!d.moved && Math.hypot(dx, dy) > 8) { d.moved = true; d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y' }
    if (!d.moved) return
    const now = performance.now()
    d.v = (e.clientX - d.x) / Math.max(8, now - d.t); d.x = e.clientX; d.t = now
    if (d.axis === 'x') {
      const edge = (idx === 0 && dx > 0) || (idx === SLOTS.length - 1 && dx < 0)
      setDx(edge ? dx * 0.3 : dx, 0)
    } else {
      setDx(0, dy * 0.6)
      root.current.style.setProperty('--fade', Math.max(0, 1 - Math.max(0, dy) / 400).toFixed(3))
    }
  }
  const onUp = (e) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.moved) {
      if (!d.target.closest('.card.main, .tag')) close()
      return
    }
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0
    if (d.axis === 'y') {
      if (dy > 90) { close(); return }
      root.current.style.setProperty('--fade', '1')
      setDx(0, 0, true)
      return
    }
    let next = idx
    if (dx < -step * 0.22 || d.v < -0.45) next = idx + 1
    if (dx > step * 0.22 || d.v > 0.45) next = idx - 1
    next = Math.max(0, Math.min(SLOTS.length - 1, next))
    // keep the finger offset, re-centre on the new stamp with a spring-ish ease
    const t = track.current
    t.style.transition = 'none'
    t.style.transform = `translate(${dx + (next - idx) * step}px, 0)`
    setIdx(next)
    requestAnimationFrame(() => requestAnimationFrame(() => setDx(0, 0, true)))
  }

  const cards = []
  for (let k = idx - 2; k <= idx + 2; k++) {
    if (k < 0 || k >= SLOTS.length) continue
    const main = k === idx
    cards.push(
      <div key={SLOTS[k].id} className={`card ${main ? 'main' : ''}`}
        style={{ width: S, height: S * 1.25, transform: `translateX(${(k - idx) * step}px) scale(${main ? 1 : 0.84})` }}
        onClick={() => !main && goTo(k)}>
        <div className="lift" ref={main ? lift : null}>
          <div className="tilt" ref={main ? tilt : null}>
            <Big slot={SLOTS[k]} />
            {SLOTS[k].got && <div className="sheen"><i /></div>}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={`inspect ${closing ? 'closing' : ''}`} ref={root}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <button className="round close" onClick={close} aria-label="Put it back"
        onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
        <svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      </button>
      <div className="inspect-stage" style={{ height: S * 1.25 }}>
        <div className="track" ref={track}>{cards}</div>
      </div>
      <Note slot={SLOTS[idx]} />
    </div>
  )
}
