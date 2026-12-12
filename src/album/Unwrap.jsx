// A new stamp arrives as a present: it drops in, wiggles, the lid pops in a burst of gold stars,
// snow and paper confetti, the stamp rises out glowing, then tucks itself into the stamp book.
// Tap anywhere to skip to the end.
import { useEffect, useMemo, useRef, useState } from 'react'
import StampArt from './StampArt'
import './unwrap.css'

const HOLD = 3300 // from the drop until the stamp heads for the book
const FLY = 750
const seeded = (seed) => () => ((seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6d2b79f5) | 0) >>> 0) / 4294967296

export default function Unwrap({ stamps, from, onDone }) {
  const [phase, setPhase] = useState('show')
  const root = useRef()
  const shown = stamps.slice(0, 3)

  // the burst: gold stars, snowflakes and red/green paper bits, flung out in every direction
  const bits = useMemo(() => {
    const rnd = seeded(stamps.length * 97 + 11)
    return Array.from({ length: 34 }, (_, i) => {
      const kind = i % 3 === 0 ? 'star' : i % 3 === 1 ? 'flake' : rnd() < 0.5 ? 'paper red' : 'paper green'
      const a = rnd() * Math.PI * 2, d = 120 + rnd() * 190
      return { kind, x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8 - 40, r: (rnd() - 0.5) * 720, s: 0.6 + rnd() * 0.8, delay: rnd() * 120 }
    })
  }, [stamps.length])

  // where the stamp book sits, so the stamps can fly into it
  useEffect(() => {
    const book = document.querySelector('.book-btn .mini-book')
    const el = root.current
    if (book && el) {
      const b = book.getBoundingClientRect()
      el.style.setProperty('--fx', `${b.left + b.width / 2 - innerWidth / 2}px`)
      el.style.setProperty('--fy', `${b.top + b.height / 2 - innerHeight / 2}px`)
    }
    const t = setTimeout(() => setPhase('fly'), HOLD)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (phase !== 'fly') return
    const t = setTimeout(() => {
      // the book swallows it
      document.querySelector('.book-btn .mini-book')?.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.25, .85)' }, { transform: 'scale(.92, 1.08)' }, { transform: 'scale(1)' }],
        { duration: 420, easing: 'ease-out' })
      onDone()
    }, FLY)
    return () => clearTimeout(t)
  }, [phase, onDone])

  return (
    <div ref={root} className={`unwrap ${phase}`} onPointerDown={(e) => { e.stopPropagation(); setPhase('fly') }}
      role="status" aria-label={`New in your stamp book: ${shown.map((s) => s.name).join(', ')}${from ? `, a gift from ${from}` : ''}`}>
      <div className="uw-glow" />
      <div className="uw-rays" />
      <div className="uw-gift">
        <div className="uw-box"><i className="uw-ribbon-v" /></div>
        <div className="uw-lid"><i className="uw-ribbon-v" /><span className="uw-bow"><b /><b /><em /></span></div>
        {from && <div className="uw-tag">from {from}</div>}
      </div>
      <div className="uw-burst">
        {bits.map((b, i) => (
          <i key={i} className={`uw-bit ${b.kind}`}
            style={{ '--x': `${b.x}px`, '--y': `${b.y}px`, '--r': `${b.r}deg`, '--s': b.s, animationDelay: `${1150 + b.delay}ms` }} />
        ))}
      </div>
      <div className="uw-stamps" data-n={shown.length}>
        {shown.map((s, i) => (
          <div key={s.id} className="uw-stamp" style={{ '--i': i - (shown.length - 1) / 2 }}>
            <StampArt stamp={s} id={`unwrap-${s.id}`} />
          </div>
        ))}
      </div>
    </div>
  )
}
