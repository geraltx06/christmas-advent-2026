// Placeholder stamp artwork, drawn as SVG so it stays crisp at any size.
// Real stamps replace this with an image (see `art` in stamps.js); the perforated edge stays.
import { memo } from 'react'
import { textures } from './textures'

const GRAIN = textures().grain

export const W = 120
export const H = 150
const R = 3.3 // perforation hole radius
const CREAM = '#f6efdf'
const PAPER = '#fbf7ec'

// Outline with semicircle bites along every edge, going clockwise.
function perforated(w, h, r) {
  const nx = 11, ny = 14
  const px = w / nx, py = h / ny
  let d = `M0 0`
  for (let i = 0; i < nx; i++) { const c = px * (i + 0.5); d += `L${c - r} 0A${r} ${r} 0 0 0 ${c + r} 0` }
  d += `L${w} 0`
  for (let i = 0; i < ny; i++) { const c = py * (i + 0.5); d += `L${w} ${c - r}A${r} ${r} 0 0 0 ${w} ${c + r}` }
  d += `L${w} ${h}`
  for (let i = nx - 1; i >= 0; i--) { const c = px * (i + 0.5); d += `L${c + r} ${h}A${r} ${r} 0 0 0 ${c - r} ${h}` }
  d += `L0 ${h}`
  for (let i = ny - 1; i >= 0; i--) { const c = py * (i + 0.5); d += `L0 ${c + r}A${r} ${r} 0 0 0 0 ${c - r}` }
  return d + 'Z'
}
export const OUTLINE = perforated(W, H, R)

const bird = (x, y, s, fg, bg, flip = false) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    <path d="M-10 2C-10-6-3-10 3-9C6-12 11-11 12-8L16-7L12-5C12 3 6 9-2 9C-6 9-9 7-10 5L-17 8L-13 2Z" fill={fg} />
    <path d="M-4-1C0 3 5 3 8-1C5 5-1 6-4-1Z" fill={bg} opacity=".55" />
    <circle cx="8" cy="-6.5" r="1.1" fill={bg} />
    <path d="M-2 9L-3 13M2 9L2 13" stroke={fg} strokeWidth="1.2" />
  </g>
)

export const MOTIFS = {
  partridge: (f, b) => (<g>
    <rect x="-2" y="6" width="4" height="22" fill={f} />
    <circle cx="0" cy="-6" r="19" fill={f} />
    {[[-9, -12], [7, -15], [-3, 2], [10, 0], [-12, 2]].map(([x, y], i) => <path key={i} d={`M${x} ${y - 4}C${x + 3} ${y - 1} ${x + 3} ${y + 4} ${x} ${y + 4}C${x - 3} ${y + 4} ${x - 3} ${y - 1} ${x} ${y - 4}Z`} fill={b} />)}
    {bird(4, 16, 0.9, f, b)}
  </g>),
  doves: (f, b) => (<g>{bird(-13, 4, 1, f, b)}{bird(13, 4, 1, f, b, true)}
    <path d="M0-14C-3-19-9-16-6-11L0-5L6-11C9-16 3-19 0-14Z" fill={f} />
    <path d="M-26 15L26 15" stroke={f} strokeWidth="2" /></g>),
  hen: (f, b) => (<g>
    <path d="M-16 6C-18-6-10-14 0-12C2-20 10-20 12-14C16-14 18-10 14-8C14 6 6 14-4 14C-10 14-14 11-16 6Z" fill={f} />
    <path d="M-16 4L-24-8L-20 6Z" fill={f} />
    <path d="M4-20L6-25L8-20L10-24L11-18Z" fill={f} />
    <circle cx="8" cy="-13" r="1.4" fill={b} />
    <path d="M-8 2C-2 8 6 6 8 0" stroke={b} strokeWidth="1.5" fill="none" />
    <path d="M-4 14L-5 21M2 14L2 21" stroke={f} strokeWidth="1.6" /></g>),
  bird: (f, b) => (<g>{bird(-2, 4, 1.3, f, b)}
    <path d="M14-18v10M14-18l6 2" stroke={f} strokeWidth="1.6" fill="none" /><circle cx="12.5" cy="-8" r="2.4" fill={f} />
    <path d="M-20-16v8" stroke={f} strokeWidth="1.6" /><circle cx="-21.5" cy="-8" r="2.4" fill={f} /></g>),
  rings: (f, b) => (<g>
    {[[-18, 6], [-9, -6], [0, -12], [9, -6], [18, 6]].map(([x, y], i) => (<g key={i} transform={`translate(${x} ${y})`}>
      <circle r="6" fill="none" stroke={f} strokeWidth="2.6" />
      <path d="M-3-6L0-10L3-6Z" fill={f} />
    </g>))}
    <path d="M-20 20C-8 14 8 14 20 20" stroke={f} strokeWidth="1.4" fill="none" strokeDasharray="2 2" /></g>),
  goose: (f, b) => (<g>
    <path d="M-18 8C-18-2-8-4 0-2C4-2 6-6 6-12C6-18 12-20 15-16L20-15L15-12C12-10 12-4 12 2C12 10 4 14-4 14C-12 14-18 12-18 8Z" fill={f} />
    <circle cx="13" cy="-16" r="1.2" fill={b} />
    <ellipse cx="-2" cy="20" rx="5" ry="6.5" fill={f} /></g>),
  swan: (f, b) => (<g>
    <path d="M-18 6C-12 14 12 14 16 4C10 6 4 6 0 2C-4-2-6-10-2-16C2-22 10-20 10-14L14-13L10-11C8-16 2-16 2-11C2-6 8 0 16 0C20 4 12 12 0 12C-10 12-16 10-18 6Z" fill={f} />
    <path d="M-24 18C-18 15-12 21-6 18S6 15 12 18S20 21 26 18" stroke={f} strokeWidth="1.6" fill="none" />
    <path d="M-24 24C-18 21-12 27-6 24S6 21 12 24S20 27 26 24" stroke={f} strokeWidth="1.2" fill="none" opacity=".7" /></g>),
  pail: (f, b) => (<g>
    <path d="M-14-6L14-6L10 20L-10 20Z" fill={f} />
    <path d="M-14-6C-14-26 14-26 14-6" stroke={f} strokeWidth="2" fill="none" />
    <path d="M-12 2L12 2M-11 12L11 12" stroke={b} strokeWidth="1.4" />
    <ellipse cx="0" cy="-6" rx="14" ry="3" fill={b} opacity=".8" /></g>),
  dancer: (f, b) => (<g>
    <circle cx="0" cy="-17" r="5" fill={f} />
    <path d="M0-11L-16 20L16 20Z" fill={f} />
    <path d="M-2-8L-20-18M2-8L20-14" stroke={f} strokeWidth="2.2" strokeLinecap="round" />
    <path d="M-10 10L10 10M-13 15L13 15" stroke={b} strokeWidth="1.2" /></g>),
  crown: (f, b) => (<g>
    <path d="M-20 12L-22-12L-10 0L0-18L10 0L22-12L20 12Z" fill={f} />
    <rect x="-20" y="14" width="40" height="5" fill={f} />
    {[-8, 0, 8].map((x) => <circle key={x} cx={x} cy="6" r="2.2" fill={b} />)}
    {[-22, 0, 22].map((x, i) => <circle key={x} cx={x} cy={[-14, -20, -14][i]} r="2.4" fill={f} />)}</g>),
  pipe: (f, b) => (<g>
    <path d="M-20 18L14-16" stroke={f} strokeWidth="6" strokeLinecap="round" />
    <path d="M14-16L20-22" stroke={f} strokeWidth="10" strokeLinecap="round" />
    {[0, 1, 2, 3].map((i) => <circle key={i} cx={-12 + i * 6} cy={10 - i * 6} r="1.2" fill={b} />)}
    <path d="M8 8v10" stroke={f} strokeWidth="1.6" /><circle cx="6.5" cy="18" r="2.4" fill={f} /></g>),
  drum: (f, b) => (<g>
    <ellipse cx="0" cy="-6" rx="18" ry="6" fill={f} />
    <path d="M-18-6L-18 14C-18 22 18 22 18 14L18-6" fill={f} />
    <path d="M-18 0L-9 16L0 0L9 16L18 0" stroke={b} strokeWidth="1.4" fill="none" />
    <ellipse cx="0" cy="-6" rx="15" ry="4" fill={b} opacity=".75" />
    <path d="M-10-20L-2-8M10-20L2-8" stroke={f} strokeWidth="2.2" strokeLinecap="round" /></g>),
  envelope: (f, b) => (<g>
    <rect x="-22" y="-14" width="44" height="30" rx="2" fill={f} />
    <path d="M-22-14L0 4L22-14" stroke={b} strokeWidth="1.8" fill="none" />
    <path d="M0 6C-2 3-6 4-5 7L0 11L5 7C6 4 2 3 0 6Z" fill={b} /></g>),
  heart: (f, b) => (<g>
    <path d="M0-6C-6-20-26-14-20 2L0 20L20 2C26-14 6-20 0-6Z" fill={f} />
    <path d="M-12-6C-10-10-6-10-4-8" stroke={b} strokeWidth="1.6" fill="none" strokeLinecap="round" /></g>),
  globe: (f, b) => (<g>
    <circle r="19" fill={f} />
    <path d="M-19 0H19M0-19C-9-8-9 8 0 19M0-19C9-8 9 8 0 19M-16-10H16M-16 10H16" stroke={b} strokeWidth="1.2" fill="none" /></g>),
  mitten: (f, b) => (<g>
    <path d="M-10 14L-12-6C-12-18 8-20 10-8L12-2C16-8 22-4 18 2L10 14Z" fill={f} />
    <rect x="-13" y="14" width="25" height="8" rx="2" fill={f} />
    <path d="M-10 18H10" stroke={b} strokeWidth="1.4" strokeDasharray="2 2" />
    <path d="M-4-8L2-2M2-8L-4-2" stroke={b} strokeWidth="1.4" /></g>),
  star: (f, b) => (<g>
    <path d="M0-22L6-7L22-6L9 4L13 20L0 11L-13 20L-9 4L-22-6L-6-7Z" fill={f} />
    <path d="M0-12L3-4L0 4L-3-4Z" fill={b} opacity=".7" /></g>),
  snowflake: (f) => (<g stroke={f} strokeWidth="2.2" strokeLinecap="round">
    {[0, 60, 120].map((a) => <g key={a} transform={`rotate(${a})`}><path d="M0-22V22M-6-16L0-10L6-16M-6 16L0 10L6 16" fill="none" /></g>)}</g>),
  mistletoe: (f, b) => (<g>
    <path d="M0-22V-6" stroke={f} strokeWidth="1.8" />
    <path d="M0-6C-14-16-22-4-14 4C-8 8-2 2 0-6ZM0-6C14-16 22-4 14 4C8 8 2 2 0-6Z" fill={f} />
    {[[-3, 2], [3, 2], [0, 7]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill={f} stroke={b} strokeWidth="1" />)}
    <path d="M-6-22C-6-28 6-28 6-22L0-20Z" fill={f} /></g>),
  cocoa: (f, b) => (<g>
    <path d="M-16-6H12V10C12 18 6 20-2 20C-10 20-16 18-16 10Z" fill={f} />
    <path d="M12-2C22-2 22 12 12 12" stroke={f} strokeWidth="3" fill="none" />
    <rect x="-10" y="-11" width="7" height="7" rx="1.5" fill={f} /><rect x="-1" y="-12" width="7" height="7" rx="1.5" fill={f} />
    <path d="M-8-16C-10-20-6-22-8-26M2-17C0-21 4-23 2-27" stroke={f} strokeWidth="1.4" fill="none" />
    <path d="M-12 4C-8 8 4 8 8 4" stroke={b} strokeWidth="1.4" fill="none" /></g>),
  bell: (f, b) => (<g>
    <path d="M0-20C-12-20-14-8-14 2L-18 12H18L14 2C14-8 12-20 0-20Z" fill={f} />
    <circle cx="0" cy="16" r="4" fill={f} /><circle cx="0" cy="-22" r="3" fill="none" stroke={f} strokeWidth="1.8" />
    <path d="M-12 7H12" stroke={b} strokeWidth="1.4" /></g>),
  house: (f, b) => (<g>
    <path d="M-20-2L0-20L20-2V20H-20Z" fill={f} />
    <rect x="-5" y="6" width="10" height="14" fill={b} />
    <rect x="-15" y="0" width="7" height="7" fill={b} /><rect x="8" y="0" width="7" height="7" fill={b} />
    <rect x="9" y="-20" width="5" height="10" fill={f} />
    <path d="M12-22C10-26 14-26 12-30" stroke={f} strokeWidth="1.4" fill="none" /></g>),
  snowman: (f, b) => (<g>
    <circle cy="10" r="12" fill={f} /><circle cy="-10" r="8.5" fill={f} />
    <path d="M-9-17H9M-6-17V-26H6V-17" fill={f} stroke={f} strokeWidth="2" />
    <circle cx="-3" cy="-11" r="1.2" fill={b} /><circle cx="3" cy="-11" r="1.2" fill={b} />
    <path d="M0-8L7-6L0-6Z" fill={b} />
    {[4, 10, 16].map((y) => <circle key={y} cy={y} r="1.4" fill={b} />)}
    <path d="M-11 0L-22-8M11 0L22-8" stroke={f} strokeWidth="1.6" /></g>),
  tree: (f, b) => (<g>
    <path d="M0-24L12-8H6L16 6H8L20 18H-20L-8 6H-16L-6-8H-12Z" fill={f} />
    <rect x="-3" y="18" width="6" height="6" fill={f} />
    {[[-4, -6], [5, 2], [-8, 12], [8, 13], [0, 9]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.8" fill={b} />)}</g>),
  cane: (f, b) => (<g>
    <path d="M6 24V-10C6-24-14-24-14-10" stroke={f} strokeWidth="8" fill="none" strokeLinecap="round" />
    {[-12, -4, 4, 12, 20].map((y) => <path key={y} d={`M2 ${y}L10 ${y - 4}`} stroke={b} strokeWidth="2" />)}
    <path d="M-10-14L-16-10M-2-21L0-15M-12-19L-6-17" stroke={b} strokeWidth="2" /></g>),
  candle: (f, b) => (<g>
    <rect x="-7" y="-6" width="14" height="26" fill={f} />
    <path d="M0-22C6-14 4-8 0-8C-4-8-6-14 0-22Z" fill={f} />
    <path d="M0-16C2-12 1-10 0-10C-1-10-2-12 0-16Z" fill={b} />
    <path d="M-7 0C-4 2-2-2 1 2S5 1 7 2" stroke={b} strokeWidth="1.4" fill="none" />
    <path d="M-16 22H16" stroke={f} strokeWidth="2.5" /></g>),
  moon: (f, b) => (<g>
    <path d="M6-20C-8-20-18-10-18 2C-18 14-8 22 4 22C12 22 18 18 20 12C6 16-6 6-2-8C0-14 2-18 6-20Z" fill={f} />
    {[[14, -14], [20, -2], [8, -4]].map(([x, y], i) => <path key={i} d={`M${x} ${y - 3}L${x + 1} ${y - 1}L${x + 3} ${y}L${x + 1} ${y + 1}L${x} ${y + 3}L${x - 1} ${y + 1}L${x - 3} ${y}L${x - 1} ${y - 1}Z`} fill={f} />)}</g>),
  snail: (f, b) => (<g>
    <path d="M-22 16H18C22 16 24 12 22 8L18 4" fill="none" stroke={f} strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="-2" cy="0" r="15" fill={f} />
    <path d="M-2 0m-10 0a10 10 0 1 1 10 10a7 7 0 1 1-7-7a4 4 0 1 1 4 4" stroke={b} strokeWidth="1.6" fill="none" />
    <path d="M14 6C16-4 18-8 16-14M18 6C22-2 24-6 24-12" stroke={f} strokeWidth="1.8" fill="none" strokeLinecap="round" />
    <circle cx="16" cy="-14" r="2" fill={f} /><circle cx="24" cy="-12" r="2" fill={f} />
    <rect x="-12" y="-28" width="16" height="11" rx="1" fill={f} transform="rotate(-10)" /></g>),
}

// Small zig-zag band like the papercut borders on the reference tickets.
const band = (y, fg, n = 14) => {
  let d = ''
  const x0 = 16, w = 88, s = w / n
  for (let i = 0; i < n; i++) d += `M${x0 + i * s} ${y + 4}L${x0 + i * s + s / 2} ${y}L${x0 + (i + 1) * s} ${y + 4}Z`
  return <path d={d} fill={fg} />
}

function StampArt({ stamp, id }) {
  const solid = stamp.style === 'solid'
  const ink = stamp.ink
  const bg = solid ? ink : CREAM
  const fg = solid ? CREAM : ink
  const accent = solid ? ink : CREAM
  const motif = MOTIFS[stamp.motif] || MOTIFS.star
  const k = `s-${id}`
  const name = stamp.label || (stamp.name.length <= 14 ? stamp.name : stamp.short)
  const title = name.toUpperCase()
  const arch = 'M22 98V52C22 32 38 24 60 24C82 24 98 32 98 52V98Z'
  if (stamp.face) {
    // a finished stamp: the artwork fills the window, with a printed denomination and imprint
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="stamp-svg" aria-hidden="true">
        <path d={OUTLINE} fill={PAPER} />
        <image href={stamp.face} x="9" y="9" width="102" height="132" preserveAspectRatio="xMidYMid slice" />
        <rect x="9" y="9" width="102" height="132" fill="none" stroke="rgba(40,30,20,.25)" strokeWidth=".5" />
        {!stamp.printed && <g fill={CREAM} style={{ paintOrder: 'stroke' }} stroke="rgba(30,40,60,.25)" strokeWidth=".6">
          <text x="15" y="134" fontFamily="Fraunces, Georgia, serif" fontWeight="600" fontSize="9">{stamp.value}</text>
          <text x="105" y="133" textAnchor="end" fontFamily="'Instrument Sans', system-ui, sans-serif" fontWeight="600" fontSize="4.4" letterSpacing=".9">TWELVE DAYS POST</text>
        </g>}
        {GRAIN && <image href={GRAIN} x="9" y="9" width="102" height="132" preserveAspectRatio="none" opacity=".35" style={{ mixBlendMode: 'multiply' }} />}
      </svg>
    )
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="stamp-svg" aria-hidden="true">
      <defs>
        <clipPath id={`${k}-a`}><path d={arch} /></clipPath>
      </defs>
      <path d={OUTLINE} fill={PAPER} />
      <rect x="9" y="9" width="102" height="132" fill={bg} />
      {band(13, fg)}
      {stamp.art ? (
        <image href={stamp.art} x="22" y="24" width="76" height="74" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${k}-a)`} />
      ) : (
        <g clipPath={`url(#${k}-a)`}>
          <path d={arch} fill={solid ? 'rgba(0,0,0,.12)' : 'rgba(0,0,0,.035)'} />
          <g transform="translate(60 64) scale(1.05)">{motif(fg, accent)}</g>
        </g>
      )}
      <path d={arch} fill="none" stroke={fg} strokeWidth="1.6" />
      <path d="M26 98V54C26 36 40 28 60 28C80 28 94 36 94 54V98" fill="none" stroke={fg} strokeWidth=".6" strokeDasharray="1.5 2" />
      {[18, 102].map((x) => <g key={x} fill={fg}><circle cx={x} cy="30" r="1.4" /><circle cx={x} cy="38" r="1.4" /><circle cx={x} cy="46" r="1.4" /></g>)}
      <path d="M16 101H104" stroke={fg} strokeWidth="1" />
      <text x="60" y="116" textAnchor="middle" fill={fg} fontFamily="Fraunces, Georgia, serif" fontWeight="600" fontSize="9.5"
        letterSpacing=".4" {...(title.length > 14 ? { textLength: 84, lengthAdjust: 'spacingAndGlyphs' } : {})}>{title}</text>
      <path d="M16 121H104" stroke={fg} strokeWidth=".5" strokeDasharray="1 1.5" />
      <text x="17" y="134" fill={fg} fontFamily="Fraunces, Georgia, serif" fontWeight="600" fontSize={stamp.value.length > 2 ? 7 : 9}>{stamp.value}</text>
      <text x="103" y="133" textAnchor="end" fill={fg} fontFamily="'Instrument Sans', system-ui, sans-serif" fontWeight="600" fontSize="4.4" letterSpacing=".9">TWELVE DAYS POST</text>
      {stamp.guest && <text x="60" y="21.5" textAnchor="middle" fill={bg} stroke={bg} strokeWidth="2.4" paintOrder="stroke" fontFamily="'Instrument Sans', system-ui, sans-serif" fontWeight="600" fontSize="5" letterSpacing="1.4">GUEST</text>}
      {stamp.guest && <text x="60" y="21.5" textAnchor="middle" fill={fg} fontFamily="'Instrument Sans', system-ui, sans-serif" fontWeight="600" fontSize="5" letterSpacing="1.4">GUEST</text>}
      {GRAIN && <image href={GRAIN} x="9" y="9" width="102" height="132" preserveAspectRatio="none" opacity=".7" style={{ mixBlendMode: 'multiply' }} />}
    </svg>
  )
}

export default memo(StampArt)

