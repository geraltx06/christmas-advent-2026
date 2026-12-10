// The cut-paper pieces of the post office, built the way you would at a craft table: every object is
// separate pieces of coloured card, each cut a little unevenly, glued in layers, each throwing its own
// small shadow on whatever sits behind it. Nothing is painted on to fake light or depth: where a part
// should look darker or nearer, it is another piece of card in another colour, raised off the one below.
// Each create*() returns an SVG <g>; mailroom.js lays them out on the room's sheets.
import { C, h, piece, poly, blob, jitter, waver, lerp, shade, vary, cut, seeded, n1 } from './paper'
import { createHolly, createStar } from './objects'

export const WOOD = { honey: '#a66d3f', oak: '#8c5733', walnut: '#5f3a23', dark: '#42281a', deep: '#29170e' }
export const GREEN = '#34513f', BERRY = '#a3242f', POSTRED = '#a52a33', BRASS = '#c99a45', PAPER = '#f1e4c8', VELVET = '#52182a'
const BRASS_LT = '#e2bd6c', CREAM = '#eadcbe', HOLE = '#1a0f0a', KRAFT = '#b98a5a'
// how far a piece stands off the card behind it; edge = the pale cut edge catching the light
const E = 0.3
export const T = {
  hair: { blur: 0.9, dist: 0.8, opacity: 0.42, edge: E },
  thin: { blur: 1.6, dist: 1.4, opacity: 0.5, edge: E },
  small: { blur: 2.6, dist: 2.3, opacity: 0.52, edge: E },
  mid: { blur: 4.5, dist: 3.8, opacity: 0.55, edge: E },
  big: { blur: 7, dist: 6, opacity: 0.58, edge: E },
  huge: { blur: 12, dist: 10, opacity: 0.6, edge: E },
}
const SERIF = 'Fraunces, Georgia, serif', HAND = 'Caveat, cursive'

const g = (attrs, ...kids) => h('g', attrs, ...kids)
const at = (x, y, ...kids) => h('g', { transform: `translate(${n1(x)} ${n1(y)})` }, ...kids)
const rot = (x, y, deg, ...kids) => h('g', { transform: `translate(${n1(x)} ${n1(y)}) rotate(${n1(deg)})` }, ...kids)
const rect = (x, y, w, hh) => poly([[x, y], [x + w, y], [x + w, y + hh], [x, y + hh]])
const line = (d, stroke, w = 1, op = 1, extra = {}) => h('path', { d, stroke, 'stroke-width': w, fill: 'none', opacity: op === 1 ? null : op, 'stroke-linecap': 'round', ...extra })
const circ = (cx, cy, r) => `M${n1(cx - r)} ${n1(cy)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`
export const text = (x, y, str, { size = 14, fill = PAPER, weight = 400, italic = false, anchor = 'middle', family = SERIF, spacing = 0, op = 1, len } = {}) =>
  h('text', { x: n1(x), y: n1(y), 'text-anchor': anchor, 'font-family': family, 'font-size': size, 'font-weight': weight, 'font-style': italic ? 'italic' : null,
    'letter-spacing': spacing || null, fill, opacity: op === 1 ? null : op, textLength: len, lengthAdjust: len ? 'spacingAndGlyphs' : null }, str)

// the light of a flame (only flames glow: the room itself is lit like a photograph, not painted)
export const glow = (cx, cy, r, op = 0.5, fill = 'glow-warm', ry) =>
  h(ry ? 'ellipse' : 'circle', ry ? { cx: n1(cx), cy: n1(cy), rx: n1(r), ry: n1(ry), fill: `url(#${fill})`, opacity: op } : { cx: n1(cx), cy: n1(cy), r: n1(r), fill: `url(#${fill})`, opacity: op })

// ---------------- cutting ----------------
// scissor cuts: corners a touch off true, long edges wavering
export const cutPoly = (pts, rnd, amp = 1, step = 18) => poly(waver(jitter(pts, rnd, amp * 1.2), rnd, step, amp * 0.55))
export const cutRect = (x, y, w, hh, rnd, amp = 1) =>
  cutPoly([[x, y], [x + w, y], [x + w, y + hh], [x, y + hh]], rnd, Math.min(amp, 0.12 * Math.min(w, hh) + 0.12))
// glued on by hand: never quite square
export const tilt = (el, cx, cy, deg) => g({ transform: `rotate(${n1(deg)} ${n1(cx)} ${n1(cy)})` }, el)
const bounds = (pts) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
  return [x0, y0, x1 - x0, y1 - y0]
}
// a filter only draws within a margin around its piece, too tight for a thin strip's shadow:
// an empty rect gives the piece room to throw it
const pad = (box, sh) => {
  if (!box || !sh) return null
  const p = sh.blur * 2.6 + sh.dist * 1.4, [x, y, w, hh] = box
  return h('rect', { x: n1(x - p), y: n1(y - p), width: n1(w + 2 * p), height: n1(hh + 2 * p), fill: '#000', 'fill-opacity': 0 })
}
// one piece of card with its own shadow
export const card = (d, color, sh = T.thin, grain = 0.8, box = null) =>
  g({ filter: sh ? cut(sh) : null }, pad(box, sh), h('path', { d, fill: color }), grain ? h('path', { d, fill: 'url(#paper-grain)', opacity: grain }) : null)
export const cardR = (x, y, w, hh, color, sh, rnd, { amp = 1, grain = 0.8 } = {}) => card(cutRect(x, y, w, hh, rnd, amp), color, sh, grain, [x, y, w, hh])
export const cardP = (pts, color, sh, rnd, { amp = 1, grain = 0.8, step = 18 } = {}) => card(cutPoly(pts, rnd, amp, step), color, sh, grain, bounds(pts))
const cardC = (cx, cy, r, color, sh, grain = 0.5) => card(circ(cx, cy, r), color, sh, grain, [cx - r, cy - r, 2 * r, 2 * r])
// a ring cut from one card (outer and inner outlines)
const ringCard = (d, color, sh, grain = 0.8, box = null) =>
  g({ filter: cut(sh) }, pad(box, sh), h('path', { d, fill: color, 'fill-rule': 'evenodd' }), h('path', { d, fill: 'url(#paper-grain)', 'fill-rule': 'evenodd', opacity: grain }))
const frameRing = (x, y, w, hh, b, color, sh, rnd, amp = 0.6) =>
  ringCard(cutRect(x, y, w, hh, rnd, amp) + cutRect(x + b, y + b, w - 2 * b, hh - 2 * b, rnd, amp * 0.6), color, sh, 0.8, [x, y, w, hh])
// a soft shadow pooled under something standing on the floor or a desk
export const contact = (cx, y, rx, ry = 3, op = 0.55) =>
  g({ filter: cut({ blur: Math.max(1.5, ry * 0.9), dist: 0.4, opacity: op, part: 'cast' }) }, pad([cx - rx, y - ry, 2 * rx, 2 * ry], { blur: ry, dist: 1 }),
    h('ellipse', { cx: n1(cx), cy: n1(y), rx: n1(rx), ry: n1(ry), fill: '#000' }))

// the outline of a strip of card (or ribbon, or twine) of width w along a polyline
export function strip(pl, w) {
  const L = [], R = []
  for (let i = 0; i < pl.length; i++) {
    const a = pl[Math.max(0, i - 1)], b = pl[Math.min(pl.length - 1, i + 1)]
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w / 2, ny = (dx / l) * w / 2
    L.push([pl[i][0] + nx, pl[i][1] + ny]); R.push([pl[i][0] - nx, pl[i][1] - ny])
  }
  return [...L, ...R.reverse()]
}
const stripCard = (pl, w, color, sh, rnd, grain = 0.5) => cardP(strip(pl, w), color, sh, rnd, { amp: Math.min(0.5, w * 0.12), grain, step: 40 })
// points along a quadratic curve, and along an arc (degrees)
const quadPts = ([x0, y0], [cx, cy], [x1, y1], n = 12) =>
  Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1] })
const arcPts = (cx, cy, r, a0, a1, n = 16, ry = r) =>
  Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * ry] })

// grain: a few short scratches along the wood, not long painted streaks
function marks(x0, y0, x1, y1, dir, rnd, color, n = 2, op = 0.34) {
  let d = ''
  const v = dir === 'v', along = v ? y1 - y0 : x1 - x0, across = v ? x1 - x0 : y1 - y0
  if (along < 8 || across < 4) return null
  for (let i = 0; i < n; i++) {
    const len = Math.min(along * 0.7, 8 + rnd() * 30), s = rnd() * (along - len), c = 2 + rnd() * (across - 4), b = (rnd() - 0.5) * 2.2
    d += v ? `M${n1(x0 + c)} ${n1(y0 + s)}Q${n1(x0 + c + b)} ${n1(y0 + s + len / 2)} ${n1(x0 + c + b * 0.3)} ${n1(y0 + s + len)}`
      : `M${n1(x0 + s)} ${n1(y0 + c)}Q${n1(x0 + s + len / 2)} ${n1(y0 + c + b)} ${n1(x0 + s + len)} ${n1(y0 + c + b * 0.3)}`
  }
  return line(d, color, 0.7, op)
}

// a run of boards, each its own strip of card with a sliver of dark backing showing between them
export function boards(x0, y0, x1, y1, { dir = 'v', size = 36, color = WOOD.honey, rnd, amt = 0.06, sh = T.thin, back = WOOD.deep, grain = 0.85, knots = 0.12, nm = 2 } = {}) {
  const out = g({}), set = g({ filter: cut(sh) })
  out.append(piece(rect(x0, y0, x1 - x0, y1 - y0), back, { grain: 0.4 }), set)
  const v = dir === 'v', end = v ? x1 : y1
  let a = v ? x0 : y0
  while (a < end - 0.5) {
    let bw = size * (0.82 + rnd() * 0.36)
    if (end - a < bw * 1.45) bw = end - a
    const gap = 1.3 + rnd() * 1.5, col = vary(color, rnd, amt)
    const [bx, by, w, hh] = v ? [a, y0 - 1, bw - gap, y1 - y0 + 2] : [x0 - 1, a, x1 - x0 + 2, bw - gap]
    const b = g(v ? { transform: `rotate(${n1((rnd() - 0.5) * 0.5)} ${n1(bx + w / 2)} ${n1(by + hh / 2)})` } : {},
      piece(cutRect(bx, by, w, hh, rnd, 0.9), col, { grain }), marks(bx, by, bx + w, by + hh, dir, rnd, shade(col, -0.15), nm + Math.floor(rnd() * 2)))
    if (rnd() < knots) {
      const kx = bx + w * (0.3 + rnd() * 0.4), ky = by + hh * (0.15 + rnd() * 0.7)
      b.append(h('ellipse', { cx: n1(v ? kx : bx + w * rnd()), cy: n1(v ? ky : by + hh * 0.5), rx: v ? 2.2 : 4.5, ry: v ? 4.5 : 2.2, fill: shade(col, -0.16) }))
    }
    set.append(b)
    a += bw
  }
  return out
}

// a raised panel: a moulding cut from darker card, the field glued on top of it
export function raised(x, y, w, hh, color, rnd, { inset = 7, sh = T.small } = {}) {
  return tilt(g({},
    cardR(x, y, w, hh, shade(color, -0.07), T.thin, rnd),
    tilt(cardR(x + inset, y + inset, w - 2 * inset, hh - 2 * inset, vary(color, rnd, 0.035), sh, rnd, { amp: 0.8 }), x + w / 2, y + hh / 2, (rnd() - 0.5) * 0.8)),
  x + w / 2, y + hh / 2, (rnd() - 0.5) * 0.7)
}

// brass bits: two layers of gold card each
const knob = (x, y, r = 3.2) => g({}, cardC(x, y, r, BRASS, T.thin, 0.4), cardC(x - r * 0.2, y - r * 0.2, r * 0.55, BRASS_LT, T.hair, 0.3))
const pull = (x, y, w, rnd) => g({},
  stripCard(quadPts([x - w / 2, y], [x, y + w * 0.4], [x + w / 2, y], 8), 2.8, BRASS, T.thin, rnd, 0.3),
  cardC(x - w / 2, y, 2.6, shade(BRASS, -0.12), T.hair, 0.3), cardC(x + w / 2, y, 2.6, shade(BRASS, -0.12), T.hair, 0.3))
const labelHolder = (x, y, w, hh, rnd) => tilt(g({}, cardR(x, y, w, hh, BRASS, T.thin, rnd, { amp: 0.3, grain: 0.3 }), cardR(x + 2, y + 1.6, w - 4, hh - 3.2, PAPER, T.hair, rnd, { amp: 0.2, grain: 0.3 })), x + w / 2, y + hh / 2, (rnd() - 0.5) * 2.4)

// a bow: two tails, two loops and a knot, five pieces of ribbon card
export function bow(x, y, size = 16, color = BERRY) {
  const s = size, rnd = seeded(Math.round(x * 7 + y * 13)), dk = shade(color, -0.1)
  return g({ transform: `translate(${n1(x)} ${n1(y)})` },
    cardP([[-1, 0], [-s * 0.42, s * 1.3], [-s * 0.22, s * 1.14], [-s * 0.08, s * 1.3], [1.5, 2]], dk, T.thin, rnd, { amp: 0.3, grain: 0.5 }),
    cardP([[1, 0], [s * 0.46, s * 1.24], [s * 0.26, s * 1.1], [s * 0.12, s * 1.26], [-1.5, 2]], dk, T.thin, rnd, { amp: 0.3, grain: 0.5 }),
    card(blob([[0, 0], [-s * 0.85, -s * 0.6], [-s * 1.04, s * 0.08], [-s * 0.62, s * 0.4]]), color, T.thin, 0.5, [-s * 1.05, -s * 0.6, s * 1.05, s]),
    card(blob([[0, 0], [s * 0.85, -s * 0.6], [s * 1.04, s * 0.08], [s * 0.62, s * 0.4]]), vary(color, rnd, 0.03), T.thin, 0.5, [0, -s * 0.6, s * 1.05, s]),
    card(blob([[-s * 0.26, -s * 0.2], [s * 0.24, -s * 0.24], [s * 0.26, s * 0.2], [-s * 0.22, s * 0.24]]), shade(color, 0.04), T.hair, 0.4, [-s * 0.3, -s * 0.3, s * 0.6, s * 0.6]))
}

// a rope of fir: a row of dark tufts, a row of lighter tufts glued over it, then berries and bulbs
export function garland(pts, rnd, { width = 18, bulbs = 0.5, berries = 0.3, color = C.pine } = {}) {
  const back = g({ filter: cut(T.small) }), front = g({ filter: cut(T.thin) }), dots = g({ filter: cut(T.hair) }), lights = []
  const tuft = (x, y, r, col) => {
    const k = 14, P = [], a0 = rnd() * Math.PI
    for (let q = 0; q < k; q++) {
      const a = a0 + (q / k) * Math.PI * 2 + rnd() * 0.2, rr = r * (q % 2 ? 0.5 : 1) * (0.85 + rnd() * 0.3)
      P.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.82])
    }
    return piece(poly(P), col, { grain: 0.7 })
  }
  pts.forEach(([x, y], i) => back.append(tuft(x, y, width * (0.5 + rnd() * 0.2), vary(i % 3 ? shade(color, -0.04) : C.forest, rnd, 0.05))))
  pts.forEach(([x, y], i) => { if (i % 2 === 0 || rnd() < 0.3) front.append(tuft(x - width * 0.1, y - width * 0.14, width * (0.32 + rnd() * 0.12), vary(shade(color, 0.08), rnd, 0.05))) })
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]
    if (rnd() < berries) for (let k = 0; k < 3; k++) dots.append(h('circle', { cx: n1(x + (k - 1) * 3.2 + (rnd() - 0.5) * 4), cy: n1(y + (k === 1 ? -3 : 1) + (rnd() - 0.5) * 3), r: 2.4, fill: vary(BERRY, rnd, 0.05) }))
    else if (rnd() < bulbs) {
      const bx = x + (rnd() - 0.5) * width * 0.6, by = y + width * 0.3
      dots.append(h('rect', { x: n1(bx - 1.6), y: n1(by - 4.4), width: 3.2, height: 2.2, fill: BRASS }), h('circle', { cx: n1(bx), cy: n1(by), r: 2.7, fill: '#ffe1a0' }))
      lights.push([bx, by])
    }
  }
  return { g: g({}, back, front, dots), lights }
}
// points along a sagging rope between hang points
export function swag(points, sag, step = 9) {
  const out = []
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i], [x1, y1] = points[i + 1], n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / step))
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n
      out.push([lerp(x0, x1, t), lerp(y0, y1, t) + Math.sin(Math.PI * t) * sag])
    }
  }
  return out
}

// ---------------- paper things ----------------
// a postcard: the white card, its picture glued on as a second piece, standing on its bottom edge
export function postcard({ w = 46, hh = 66, art = null, tone = '#2b3f63', motif = null, back = PAPER, label, rnd = Math.random }) {
  const out = g({})
  out.append(piece(cutRect(-w / 2, -hh, w, hh, rnd, 0.5), back, { grain: 0.6 }))
  const ix = -w / 2 + 3.4, iy = -hh + 3.4, iw = w - 6.8, ih = hh - 6.8
  if (art) {
    out.append(g({ filter: cut(T.hair) }, h('image', { href: art, x: n1(ix), y: n1(iy), width: n1(iw), height: n1(ih), preserveAspectRatio: 'xMidYMid slice' })))
  } else {
    out.append(cardR(ix, iy, iw, ih, tone, T.hair, rnd, { amp: 0.3, grain: 0.5 }))
    out.append(cardC(0, iy + ih * 0.42, iw * 0.3, shade(tone, 0.07), T.hair, 0.4))
    if (motif) out.append(h('g', { transform: `translate(0 ${n1(iy + ih * 0.42)}) scale(${n1(iw / 64)})` }, motif))
    if (label) out.append(text(0, iy + ih - 6, label, { size: Math.max(5, iw * 0.16), italic: true, fill: '#fbf3e4', op: 0.9 }))
  }
  return out
}

// an envelope, back side: the body, its folded sides and the flap each a piece, and a wax seal
export function envelope({ w = 54, hh = 36, color = '#f3e7cf', seal = BERRY, flap = true, rnd = Math.random, lines = false }) {
  const out = g({}), col = vary(color, rnd, 0.02)
  out.append(piece(cutRect(-w / 2, -hh / 2, w, hh, rnd, 0.4), col, { grain: 0.5 }))
  if (flap) {
    out.append(cardP([[-w / 2, hh / 2], [-w * 0.06, hh * 0.04], [-w * 0.02, hh / 2]], shade(col, -0.03), T.hair, rnd, { amp: 0.2, grain: 0.4 }),
      cardP([[w / 2, hh / 2], [w * 0.06, hh * 0.04], [w * 0.02, hh / 2]], shade(col, -0.04), T.hair, rnd, { amp: 0.2, grain: 0.4 }),
      cardP([[-w / 2, -hh / 2], [w / 2, -hh / 2], [0, hh * 0.14]], shade(col, 0.015), T.hair, rnd, { amp: 0.2, grain: 0.4 }))
  }
  if (lines) out.append(line(`M${n1(-w * 0.3)} ${n1(hh * 0.12)}l${n1(w * 0.4)} 0M${n1(-w * 0.3)} ${n1(hh * 0.25)}l${n1(w * 0.3)} 0`, '#4a3a2a', 0.9, 0.5))
  if (seal) {
    const r = Math.min(w, hh) * 0.16, P = []
    for (let q = 0; q < 12; q++) { const a = (q / 12) * Math.PI * 2, rr = r * (q % 2 ? 0.86 : 1) * (0.92 + rnd() * 0.16); P.push([Math.cos(a) * rr, hh * 0.1 + Math.sin(a) * rr]) }
    out.append(card(blob(P), seal, T.thin, 0.4, [-r, hh * 0.1 - r, 2 * r, 2 * r]), cardC(0, hh * 0.1, r * 0.55, shade(seal, -0.08), T.hair, 0.3))
  }
  return out
}

// an envelope's face: address in ink, a stamp glued in the corner, a postmark over it
export function letterFace({ w = 54, hh = 36, color = '#f3e7cf', stampInk = POSTRED, rnd = Math.random }) {
  const out = g({})
  out.append(piece(cutRect(-w / 2, -hh / 2, w, hh, rnd, 0.4), vary(color, rnd, 0.02), { grain: 0.5 }))
  const sw = Math.max(6, w * 0.16), sh = sw * 1.2
  out.append(g({ filter: cut(T.hair), transform: `translate(${n1(w / 2 - sw / 2 - 3)} ${n1(-hh / 2 + sh / 2 + 3)})` }, miniStamp(sw, sh, stampInk, { rnd })))
  out.append(line(`M${n1(w / 2 - sw - 6)} ${n1(-hh / 2 + 5)}q3 3 0 6q-3 3 0 6`, '#3b3a4a', 0.6, 0.45))
  let d = ''
  for (let i = 0; i < 3; i++) {
    const y = -hh * 0.02 + i * hh * 0.15, x0 = -w * 0.22, len = w * (0.42 - i * 0.06)
    d += `M${n1(x0)} ${n1(y)}`
    for (let k = 1; k <= 6; k++) d += `Q${n1(x0 + (len * (k - 0.5)) / 6)} ${n1(y - 1.6 + rnd() * 1.2)} ${n1(x0 + (len * k) / 6)} ${n1(y + (rnd() - 0.5))}`
  }
  out.append(line(d, '#3b3a4a', 0.9, 0.6))
  return out
}

// a parcel in brown paper: the shaded side, the lid and the front cut separately, twine glued over
export function parcel({ w = 40, hh = 28, top = 8, color = KRAFT, twine = '#e9dcc0', label = true, ribbon = null, rnd = Math.random }) {
  const out = g({}), col = vary(color, rnd, 0.05), tx = top * 0.6, vx = -w * 0.05
  out.append(cardP([[w / 2 - 1, 0], [w / 2 - 1, -hh], [w / 2 + tx, -hh - top], [w / 2 + tx, -top]], shade(col, -0.15), T.hair, rnd, { amp: 0.4 }))
  out.append(cardP([[-w / 2, -hh + 1], [-w / 2 + tx, -hh - top], [w / 2 + tx, -hh - top], [w / 2, -hh + 1]], shade(col, 0.08), T.hair, rnd, { amp: 0.4 }))
  out.append(cardR(-w / 2, -hh, w, hh, col, T.thin, rnd, { amp: 0.6, grain: 0.85 }))
  const tc = ribbon || twine, tw = ribbon ? 3.6 : 1.5
  out.append(g({ filter: cut(T.hair) },
    piece(poly(strip([[vx, 0.5], [vx, -hh]], tw)), tc, { grain: 0.4 }),
    piece(poly(strip([[vx, -hh], [vx + tx, -hh - top]], tw * 0.8)), shade(tc, 0.04), { grain: 0.4 }),
    piece(poly(strip([[-w / 2, -hh * 0.52], [w / 2, -hh * 0.52]], tw)), tc, { grain: 0.4 }),
    piece(poly(strip([[w / 2, -hh * 0.52], [w / 2 + tx, -hh * 0.52 - top]], tw * 0.8)), shade(tc, -0.06), { grain: 0.4 }),
    piece(poly(strip([[-w / 2 + tx / 2, -hh - top / 2], [w / 2 + tx / 2, -hh - top / 2]], tw * 0.8)), shade(tc, 0.04), { grain: 0.4 })))
  if (ribbon) out.append(bow(vx + tx * 0.5, -hh - top * 0.5, Math.min(12, w * 0.26), ribbon))
  else out.append(line(`M${n1(vx + tx * 0.5)} ${n1(-hh - top / 2)}c-5 -6 -9 -1 0 0c5 -6 9 -1 0 0`, twine, 1.2))
  if (label && w > 26) out.append(g({}, cardR(w * 0.08, -hh * 0.42, w * 0.32, hh * 0.3, PAPER, T.hair, rnd, { amp: 0.3, grain: 0.4 }),
    line(`M${n1(w * 0.12)} ${n1(-hh * 0.32)}l${n1(w * 0.22)} 0M${n1(w * 0.12)} ${n1(-hh * 0.22)}l${n1(w * 0.16)} 0`, '#4a3a2a', 0.8, 0.6)))
  return out
}

// a tiny perforated stamp (for drawers, the desk, the noticeboard)
export function miniStamp(w, hh, color, { rnd = Math.random } = {}) {
  const r = Math.max(0.6, w * 0.06), nx = Math.max(3, Math.round(w / (r * 3))), ny = Math.max(3, Math.round(hh / (r * 3)))
  let d = 'M0 0'
  for (let i = 0; i < nx; i++) { const c = (w / nx) * (i + 0.5); d += `L${n1(c - r)} 0A${n1(r)} ${n1(r)} 0 0 0 ${n1(c + r)} 0` }
  d += `L${n1(w)} 0`
  for (let i = 0; i < ny; i++) { const c = (hh / ny) * (i + 0.5); d += `L${n1(w)} ${n1(c - r)}A${n1(r)} ${n1(r)} 0 0 0 ${n1(w)} ${n1(c + r)}` }
  d += `L${n1(w)} ${n1(hh)}`
  for (let i = nx - 1; i >= 0; i--) { const c = (w / nx) * (i + 0.5); d += `L${n1(c + r)} ${n1(hh)}A${n1(r)} ${n1(r)} 0 0 0 ${n1(c - r)} ${n1(hh)}` }
  d += `L0 ${n1(hh)}`
  for (let i = ny - 1; i >= 0; i--) { const c = (hh / ny) * (i + 0.5); d += `L0 ${n1(c + r)}A${n1(r)} ${n1(r)} 0 0 0 0 ${n1(c - r)}` }
  return g({ transform: `translate(${n1(-w / 2)} ${n1(-hh / 2)})` }, h('path', { d: d + 'Z', fill: '#fbf7ec' }),
    h('rect', { x: n1(w * 0.14), y: n1(hh * 0.12), width: n1(w * 0.72), height: n1(hh * 0.76), fill: vary(color, rnd, 0.03) }),
    h('circle', { cx: n1(w / 2), cy: n1(hh * 0.45), r: n1(w * 0.18), fill: '#fbf3e4', opacity: 0.55 }))
}

// ---------------- walls ----------------
// one stretch of panelled wall: boards above, a picture rail, green raised panels below a chair rail,
// a skirting board. under = [x0, x1, top]: a window sill sits there, so the panels under it are short.
export function wallSection(x0, x1, y0, y1, { rail, base, picture, rnd, tone = 0, panelW = 100, under = null }) {
  const out = g({}), green = shade(GREEN, tone)
  out.append(boards(x0, y0, x1, rail + 4, { size: 38, color: shade(WOOD.honey, tone), rnd }))
  out.append(piece(rect(x0, rail, x1 - x0, base - rail), shade(green, -0.06), { grain: 0.7 }))
  const n = Math.max(1, Math.round((x1 - x0) / panelW)), pw = (x1 - x0) / n
  for (let i = 0; i < n; i++) {
    const px = x0 + i * pw
    if (under && px + pw > under[0] && px < under[1]) out.append(raised(px + 7, under[2], pw - 14, base - under[2] - 12, green, rnd, { inset: 6 }))
    else out.append(raised(px + 7, rail + 18, pw - 14, base - rail - 30, green, rnd))
  }
  if (picture != null) out.append(cardR(x0 - 4, picture, x1 - x0 + 8, 7, shade(WOOD.walnut, tone), T.small, rnd, { amp: 0.5 }))
  out.append(cardR(x0 - 4, rail - 2, x1 - x0 + 8, 12, shade(WOOD.walnut, tone), T.small, rnd, { amp: 0.6 }),
    cardR(x0 - 6, rail - 8, x1 - x0 + 12, 7, shade(WOOD.oak, tone), T.thin, rnd, { amp: 0.5 }))
  out.append(cardR(x0 - 4, base, x1 - x0 + 8, y1 - base + 2, shade(WOOD.dark, tone), T.small, rnd, { amp: 0.6 }),
    cardR(x0 - 4, base - 3, x1 - x0 + 8, 6, shade(WOOD.oak, tone - 0.03), T.thin, rnd, { amp: 0.4 }))
  return out
}

// window: the hole in the wall, centred on cx, from the top of its arch y0 to the sill y1
export const WINDOW = { cx: 800, x0: 655, x1: 945, y0: 205, y1: 545, frame: 16 }
export const archPath = (x0, x1, y0, y1) => {
  const r = (x1 - x0) / 2, sy = y0 + r
  return `M${n1(x0)} ${n1(y1)}L${n1(x0)} ${n1(sy)}A${n1(r)} ${n1(r)} 0 0 1 ${n1(x1)} ${n1(sy)}L${n1(x1)} ${n1(y1)}Z`
}
const archPts = (x0, x1, y0, y1, n = 26) => {
  const r = (x1 - x0) / 2, cx = (x0 + x1) / 2, sy = y0 + r
  return [[x0, y1], ...arcPts(cx, sy, r, 180, 360, n), [x1, y1]]
}

export function createBackWall({ x0 = 150, x1 = 1450, y0 = 96, y1 = 700, seed = 11 } = {}) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj back-wall' }), W = WINDOW
  const r = (W.x1 - W.x0) / 2, f = W.frame, ix0 = W.x0 + f, ix1 = W.x1 - f, sy = W.y0 + r
  out.append(h('defs', {}, h('clipPath', { id: 'wall-hole' }, h('path', { d: rect(x0, y0, x1 - x0, y1 - y0) + archPath(W.x0 + 2, W.x1 - 2, W.y0 + 2, W.y1), 'clip-rule': 'evenodd' }))))
  out.append(g({ 'clip-path': 'url(#wall-hole)' }, wallSection(x0, x1, y0, y1, { rail: 440, base: 606, picture: 176, rnd, panelW: 108, under: [W.x0 - 26, W.x1 + 26, W.y1 + 26] })))
  // the window: a walnut casing, an oak sash inside it, a keystone, cream glazing bars
  const ring = (o, i, color, sh) => ringCard(cutPoly(o, rnd, 0.7) + cutPoly(i, rnd, 0.5), color, sh, 0.85, bounds(o))
  out.append(ring(archPts(W.x0 - 18, W.x1 + 18, W.y0 - 18, W.y1 + 4), archPts(W.x0 - 1, W.x1 + 1, W.y0 - 1, W.y1 + 4), WOOD.walnut, T.big))
  out.append(ring(archPts(W.x0 - 4, W.x1 + 4, W.y0 - 4, W.y1 + 2), archPts(ix0, ix1, W.y0 + f, W.y1 + 2), WOOD.oak, T.small))
  const mun = g({}), mw = 6, third = (ix1 - ix0) / 3
  for (const x of [ix0 + third, ix0 + 2 * third]) {
    const yTop = sy - Math.sqrt(Math.max(0, (r - f) ** 2 - (x - W.cx) ** 2)) + 1
    mun.append(cardR(x - mw / 2, yTop, mw, W.y1 - yTop, CREAM, T.thin, rnd, { amp: 0.35, grain: 0.5 }))
  }
  for (const y of [sy, sy + (W.y1 - sy) * 0.36, sy + (W.y1 - sy) * 0.7]) mun.append(cardR(ix0, y - mw / 2, ix1 - ix0, mw, vary(CREAM, rnd, 0.02), T.thin, rnd, { amp: 0.35, grain: 0.5 }))
  for (const a of [-150, -115, -65, -30]) {
    const rad = (a * Math.PI) / 180
    mun.append(stripCard([[W.cx, sy], [W.cx + Math.cos(rad) * (r - f), sy + Math.sin(rad) * (r - f)]], 5, CREAM, T.thin, rnd))
  }
  mun.append(card(`M${W.cx - 28} ${sy + 2}A28 28 0 0 1 ${W.cx + 28} ${sy + 2}Z`, CREAM, T.thin, 0.5, [W.cx - 28, sy - 28, 56, 30]))
  out.append(mun)
  // snow drifted into the corners of the lower panes: torn white paper
  for (let i = 0; i < 3; i++) {
    const px0 = ix0 + i * third + mw / 2 + 1, px1 = px0 + third - mw - 2
    const P = [[px0, W.y1], [px0, W.y1 - 15 - rnd() * 8], [px0 + 10, W.y1 - 9], [px0 + 22 + rnd() * 10, W.y1 - 5], [px1 - 18, W.y1 - 4], [px1 - 6, W.y1 - 10], [px1, W.y1 - 18 - rnd() * 6], [px1, W.y1]]
    out.append(card(blob(P), vary('#f1efe8', rnd, 0.01), T.thin, 0.5, bounds(P)))
  }
  // keystone, then the sill on two brackets
  out.append(cardP([[W.cx - 15, W.y0 - 26], [W.cx + 15, W.y0 - 26], [W.cx + 10, W.y0 + 8], [W.cx - 10, W.y0 + 8]], WOOD.walnut, T.mid, rnd, { amp: 0.5 }),
    cardP([[W.cx - 10, W.y0 - 21], [W.cx + 10, W.y0 - 21], [W.cx + 7, W.y0 + 3], [W.cx - 7, W.y0 + 3]], WOOD.oak, T.thin, rnd, { amp: 0.4 }))
  for (const bx of [W.x0 + 6, W.x1 - 22]) out.append(cardP([[bx, W.y1 + 16], [bx + 16, W.y1 + 16], [bx + 16, W.y1 + 24], [bx + 10, W.y1 + 40], [bx + 4, W.y1 + 40], [bx, W.y1 + 26]], WOOD.walnut, T.mid, rnd, { amp: 0.4 }))
  out.append(cardR(W.x0 - 26, W.y1 + 8, W.x1 - W.x0 + 52, 10, WOOD.walnut, T.big, rnd, { amp: 0.6 }),
    cardP([[W.x0 - 22, W.y1 - 3], [W.x1 + 22, W.y1 - 3], [W.x1 + 27, W.y1 + 9], [W.x0 - 27, W.y1 + 9]], WOOD.oak, T.mid, rnd, { amp: 0.6 }))
  return out
}

// a garland draped over the arch with a bow at the crown
export function createWindowGarland({ seed = 14 } = {}) {
  const rnd = seeded(seed), W = WINDOW, r = (W.x1 - W.x0) / 2 + 12, sy = W.y0 + r - 12, pts = []
  for (let a = 180; a <= 360; a += 7) pts.push([W.cx + Math.cos((a * Math.PI) / 180) * r, sy + Math.sin((a * Math.PI) / 180) * r + (rnd() - 0.5) * 2])
  const tailL = [], tailR = []
  for (let k = 1; k <= 6; k++) { tailL.push([W.x0 - 12 + Math.sin(k) * 2, sy + k * 12]); tailR.push([W.x1 + 12 - Math.sin(k) * 2, sy + k * 12]) }
  const ga = garland([...tailL.reverse(), ...pts, ...tailR], rnd, { width: 20, bulbs: 0.45, berries: 0.25 })
  return { g: g({ class: 'paper-obj window-garland' }, ga.g, bow(W.cx, W.y0 - 14, 20)), lights: ga.lights }
}

// on the sill: a poinsettia in a pot and a candle in a brass dish
export function createSillThings({ seed = 15 } = {}) {
  const rnd = seeded(seed), W = WINDOW, out = g({ class: 'paper-obj sill' }), px = W.x0 + 30, py = W.y1 - 3
  out.append(contact(px, py, 18, 2.5), contact(W.x1 - 34, py, 14, 2.5))
  out.append(cardP([[px - 13, py], [px - 16, py - 20], [px + 16, py - 20], [px + 13, py]], '#9b4a2c', T.mid, rnd, { amp: 0.5 }),
    cardR(px - 18, py - 25, 36, 7, '#b35a36', T.thin, rnd, { amp: 0.4 }))
  const leaf = (a, len, col) => {
    const rad = (a * Math.PI) / 180, cx = px, cy = py - 30, ex = cx + Math.cos(rad) * len, ey = cy + Math.sin(rad) * len * 0.8
    const nx = -Math.sin(rad) * 5, ny = Math.cos(rad) * 5
    return cardP([[cx, cy], [lerp(cx, ex, 0.5) + nx, lerp(cy, ey, 0.5) + ny], [ex, ey], [lerp(cx, ex, 0.5) - nx, lerp(cy, ey, 0.5) - ny]], col, T.thin, rnd, { amp: 0.3, grain: 0.5 })
  }
  for (let i = 0; i < 5; i++) out.append(leaf(-180 + i * 45 + (rnd() - 0.5) * 10, 20 + rnd() * 6, vary('#2f5a3e', rnd, 0.04)))
  for (let i = 0; i < 7; i++) out.append(leaf(-165 + i * 25 + (rnd() - 0.5) * 10, 14 + rnd() * 7, vary('#b3242f', rnd, 0.05)))
  for (const [dx, dy] of [[0, 0], [-2.6, 1.8], [2.4, 1.6]]) out.append(cardC(px + dx, py - 30 + dy, 1.8, '#e8c25a', T.hair, 0.3))
  const cx = W.x1 - 34
  out.append(cardP([[cx - 13, py], [cx - 9, py - 6], [cx + 9, py - 6], [cx + 13, py]], BRASS, T.mid, rnd, { amp: 0.3, grain: 0.4 }),
    cardR(cx - 6, py - 42, 12, 37, '#f3ead6', T.thin, rnd, { amp: 0.4, grain: 0.5 }),
    cardP([[cx - 6, py - 42], [cx - 1, py - 42], [cx - 2, py - 32], [cx - 4, py - 34], [cx - 6, py - 30]], '#fbf5e6', T.hair, rnd, { amp: 0.2, grain: 0.3 }),
    line(`M${cx} ${py - 42}l0 -4`, '#2a1a12', 1.2),
    h('path', { d: `M${cx} ${py - 60}C${cx + 6} ${py - 52} ${cx + 4} ${py - 46} ${cx} ${py - 46}C${cx - 4} ${py - 46} ${cx - 6} ${py - 52} ${cx} ${py - 60}Z`, fill: '#ffd37a' }),
    h('path', { d: `M${cx} ${py - 54}C${cx + 2} ${py - 50} ${cx + 1.5} ${py - 48} ${cx} ${py - 48}C${cx - 1.5} ${py - 48} ${cx - 2} ${py - 50} ${cx} ${py - 54}Z`, fill: '#fff6d8' }))
  out.append(glow(cx, py - 52, 34, 0.5))
  return { g: out, flame: [cx, py - 52] }
}

// ---------------- the stage around the room: wings, ground rows, borders ----------------
// The room is built like a toy theatre: no wall or floor is drawn in perspective. The side walls are
// wings (flat wall sections standing one in front of the other), the floor is ground rows (strips of
// planking, one per depth) and the ceiling is borders (beams hung across the top). A sheet at depth D
// keeps the room's heights: rail, skirting and floor line land where they would on a real side wall.
const atDepth = (D) => ({ rail: 450 - 10 / D, base: 450 + 156 / D, picture: 450 - 274 / D, floor: 450 + 170 / D })

export function createWing({ side = 'left', edge, D, span = 640, top = 50, seed = 21, tone = -0.05, things = [] }) {
  const rnd = seeded(seed), L = atDepth(D), y1 = L.floor + 5
  const x0 = side === 'left' ? edge - span : edge, x1 = side === 'left' ? edge : edge + span
  const out = g({ class: `paper-obj wing wing-${side}`, filter: cut(T.huge) })
  out.append(wallSection(x0, x1, top, y1, { rail: L.rail, base: L.base, picture: L.picture, rnd, tone, panelW: 104 }))
  // a corner post finishes the wing's inner edge, with a lighter strip glued down its face
  const px = side === 'left' ? edge - 20 : edge
  out.append(cardR(px, top - 4, 20, y1 - top + 4, shade(WOOD.walnut, tone), T.mid, rnd, { amp: 0.6 }),
    cardR(px + 5, top - 4, 7, y1 - top + 4, shade(WOOD.oak, tone), T.hair, rnd, { amp: 0.4 }))
  for (const t of things) out.append(t)
  return out
}

// a ground row at depth D, from its top edge (where things at that depth stand) down to bottom.
// Its planks aim at the vanishing point, so at rest the rows join into one floor; walk about and
// they slide over one another like the strips of card they are. rug: { X0, X1, y0, y1, back, front }
// in floor units (X0/X1 world x at the back wall) and design y.
export function createFloorRow({ D, x0, x1, bottom, seed = 51, rug = null }) {
  const rnd = seeded(seed), top = atDepth(D).floor, out = g({ class: 'paper-obj floor-row' })
  const X = (wx, y) => 800 + ((wx - 800) * (y - 450)) / 170 // a line on the floor at world x, seen at height y
  const quad = (wa, wb, ya, yb) => [[X(wa, ya), ya], [X(wb, ya), ya], [X(wb, yb), yb], [X(wa, yb), yb]]
  out.append(piece(cutPoly([[x0, top], [x1, top], [x1, bottom], [x0, bottom]], rnd, 1.2, 26), '#1f120b', { grain: 0.4, filter: cut({ blur: 3.2, dist: 0.4, opacity: 0.6 }) }))
  const planks = g({ filter: cut(T.thin) }), P = 46
  const Xmin = 800 + (x0 - 800) * D - P, Xmax = 800 + (x1 - 800) * D + P
  for (let wx = Math.floor((Xmin - 800) / P) * P + 800; wx < Xmax; wx += P) {
    const gap = 2.4 + rnd() * 1.4, col = vary(rnd() < 0.5 ? WOOD.walnut : '#6c432a', rnd, 0.05)
    const cuts = [top + 0.6 + rnd() * 0.8]
    if (rnd() < 0.35) cuts.push(lerp(top + 14, bottom - 14, rnd()))
    cuts.push(bottom + 2)
    for (let k = 0; k < cuts.length - 1; k++) {
      const ya = cuts[k] + (k ? 1.4 : 0), yb = cuts[k + 1], c = k ? vary(col, rnd, 0.04) : col
      const pl = g({}, piece(cutPoly(quad(wx, wx + P - gap, ya, yb), rnd, 0.5, 30), c, { grain: 0.85 }))
      // a few scratches of grain along the plank
      let d = ''
      for (let m = 0; m < 2; m++) {
        const wc = wx + 6 + rnd() * (P - gap - 12), t0 = lerp(ya, yb, rnd() * 0.7), t1 = Math.min(yb, t0 + 10 + rnd() * 30)
        d += `M${n1(X(wc, t0))} ${n1(t0)}L${n1(X(wc + (rnd() - 0.5) * 2, t1))} ${n1(t1)}`
      }
      pl.append(line(d, shade(c, -0.15), 0.7, 0.35))
      planks.append(pl)
    }
  }
  out.append(planks)
  if (rug) {
    const ya = Math.max(top + 2, rug.y0), yb = Math.min(bottom, rug.y1)
    if (yb > ya) {
      const R = g({})
      R.append(card(cutPoly(quad(rug.X0, rug.X1, ya, yb), rnd, 0.6, 30), '#7d2230', T.small, 0.9))
      const bands = g({ filter: cut(T.hair) })
      const ys = [rug.back ? ya + 6 : ya - 1, rug.front ? yb - 6 : yb + 1], ys2 = [rug.back ? ya + 14 : ya - 1, rug.front ? yb - 14 : yb + 1]
      for (const [a, b, c, yy] of [[rug.X0 + 8, rug.X0 + 15, '#e2c98f', ys], [rug.X1 - 15, rug.X1 - 8, '#e2c98f', ys], [rug.X0 + 22, rug.X0 + 32, '#2f5541', ys2], [rug.X1 - 32, rug.X1 - 22, '#2f5541', ys2]])
        bands.append(piece(cutPoly(quad(a, b, yy[0], yy[1]), rnd, 0.3, 30), vary(c, rnd, 0.02), { grain: 0.6 }))
      if (rug.back) bands.append(piece(cutPoly(quad(rug.X0 + 8, rug.X1 - 8, ya + 4, ya + 7), rnd, 0.3, 30), '#e2c98f', { grain: 0.5 }),
        piece(cutPoly(quad(rug.X0 + 22, rug.X1 - 22, ya + 10, ya + 14), rnd, 0.3, 30), '#2f5541', { grain: 0.5 }))
      if (rug.front) bands.append(piece(cutPoly(quad(rug.X0 + 8, rug.X1 - 8, yb - 7, yb - 4), rnd, 0.3, 30), '#e2c98f', { grain: 0.5 }),
        piece(cutPoly(quad(rug.X0 + 22, rug.X1 - 22, yb - 14, yb - 10), rnd, 0.3, 30), '#2f5541', { grain: 0.5 }))
      // little diamonds in the corners
      for (const [wx, y] of [...(rug.back ? [[rug.X0 + 64, ya + 26], [rug.X1 - 64, ya + 26]] : []), ...(rug.front ? [[rug.X0 + 64, yb - 26], [rug.X1 - 64, yb - 26]] : [])]) {
        const x = X(wx, y), s = 7 * ((y - 450) / 170)
        bands.append(piece(poly([[x, y - s * 0.6], [x + s, y], [x, y + s * 0.6], [x - s, y]]), '#e2c98f', { grain: 0.5 }))
      }
      R.append(bands)
      // fringe along the back and front edges
      let fr = ''
      for (let wx = rug.X0 + 4; wx < rug.X1; wx += 7) {
        if (rug.back) fr += `M${n1(X(wx, ya))} ${n1(ya)}l0 -5`
        if (rug.front) fr += `M${n1(X(wx, yb))} ${n1(yb)}l0 6`
      }
      if (fr) R.append(line(fr, '#e2c98f', 1.6, 0.9))
      out.append(R)
    }
  }
  return out
}

// a border: the ceiling's boards running across, ending in a beam with a row of little blocks under it
export function createBorder({ bottom, x0, x1, top = -90, seed = 41 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj border', filter: cut(T.big) })
  out.append(boards(x0, top, x1, bottom - 22, { dir: 'h', size: 24, color: '#56341f', back: '#1a0f09', rnd, knots: 0.03, nm: 1 }))
  const beam = [[x0, bottom - 28], [x1, bottom - 28]]
  for (let x = x1; x > x0; x -= 26 + rnd() * 30) beam.push([x, bottom + (rnd() - 0.5) * 2.4])
  beam.push([x0, bottom])
  out.append(card(poly(beam), WOOD.walnut, T.mid, 0.85, [x0, bottom - 28, x1 - x0, 28]),
    cardR(x0, bottom - 30, x1 - x0, 6, WOOD.oak, T.thin, rnd, { amp: 0.5 }))
  const den = g({ filter: cut(T.thin) })
  for (let x = x0 + 8 + rnd() * 10; x < x1; x += 34) den.append(piece(cutRect(x, bottom - 1, 14, 8, rnd, 0.4), vary(WOOD.dark, rnd, 0.04), { grain: 0.5 }))
  out.append(den)
  return out
}

// ---------------- pictures, lights and the door ----------------
// a framed picture: frame, gold slip and mat each a piece; inner = a little print drawn in a unit box
export function frame(x, y, w, hh, inner, { color = WOOD.dark, mat = PAPER, gold = true, seed = 3 } = {}) {
  const rnd = seeded(seed + Math.round(x)), b = Math.max(5, w * 0.11)
  return g({ transform: `translate(${n1(x)} ${n1(y)}) rotate(${n1((rnd() - 0.5) * 3.5)} ${n1(w / 2)} ${n1(-hh * 0.18)})` },
    line(`M${n1(w * 0.2)} 0L${n1(w / 2)} ${n1(-hh * 0.18)}L${n1(w * 0.8)} 0`, '#2a1a12', 0.9, 0.8),
    cardR(0, 0, w, hh, color, T.mid, rnd, { amp: 0.5 }),
    gold ? frameRing(b * 0.45, b * 0.45, w - b * 0.9, hh - b * 0.9, b * 0.4, BRASS, T.hair, rnd, 0.3) : null,
    cardR(b, b, w - 2 * b, hh - 2 * b, mat, T.thin, rnd, { amp: 0.3, grain: 0.5 }),
    g({ filter: cut(T.hair) }, h('g', { transform: `translate(${n1(b + 4)} ${n1(b + 4)}) scale(${n1(w - 2 * b - 8)} ${n1(hh - 2 * b - 8)})` }, inner)))
}
// little prints for the frames, in a unit box
export const scenes = {
  snowyHill: () => g({}, h('rect', { width: 1, height: 1, fill: '#24405f' }), h('path', { d: 'M0 .7Q.3 .5 .55 .66T1 .6V1H0Z', fill: '#e8edf2' }),
    h('path', { d: 'M.62 .62L.7 .38L.78 .62Z', fill: '#2f5541' }), h('circle', { cx: 0.25, cy: 0.25, r: 0.08, fill: '#e7c46a' })),
  pillarBox: () => g({}, h('rect', { width: 1, height: 1, fill: '#e9dcc0' }), h('path', { d: 'M.38 .9V.35Q.5 .18 .62 .35V.9Z', fill: POSTRED }),
    h('rect', { x: 0.42, y: 0.42, width: 0.16, height: 0.03, fill: '#2a1a12' }), h('rect', { x: 0.33, y: 0.88, width: 0.34, height: 0.06, fill: '#2a1a12' })),
  stampSheet: () => g({}, h('rect', { width: 1, height: 1, fill: '#efe2c4' }),
    ...[0, 1, 2].flatMap((i) => [0, 1].map((j) => h('rect', { x: 0.12 + i * 0.27, y: 0.14 + j * 0.4, width: 0.2, height: 0.3, fill: ['#b3262d', '#2f5d8a', '#2f5d3c'][(i + j) % 3] })))),
  portrait: () => g({}, h('rect', { width: 1, height: 1, fill: '#3b4a3a' }), h('ellipse', { cx: 0.5, cy: 0.42, rx: 0.17, ry: 0.2, fill: '#e3c7a6' }),
    h('path', { d: 'M.2 1Q.25 .62 .5 .62T.8 1Z', fill: '#7a2d33' }), h('path', { d: 'M.33 .36Q.5 .1 .67 .36L.62 .3Q.5 .2 .38 .3Z', fill: '#efe7d6' })),
}

// a wall sconce: brass backplate, arm, a little lantern of amber card
export function sconce(x, y, s = 1) {
  const rnd = seeded(Math.round(x + y))
  return g({ transform: `translate(${n1(x)} ${n1(y)}) scale(${s})` },
    card(blob([[-6, -10], [6, -10], [8, 10], [-8, 10]]), BRASS, T.thin, 0.4, [-8, -10, 16, 20]),
    stripCard(quadPts([0, 2], [14, 2], [14, -10], 6), 2.6, shade(BRASS, -0.05), T.thin, rnd, 0.3),
    cardR(5, -14, 18, 3, WOOD.dark, T.thin, rnd, { amp: 0.2, grain: 0.4 }),
    cardP([[6, -14], [22, -14], [20, -34], [8, -34]], '#f2b85e', T.thin, rnd, { amp: 0.3, grain: 0.2 }),
    cardP([[9.5, -16], [18.5, -16], [17, -31], [11, -31]], '#fde7ad', T.hair, rnd, { amp: 0.2, grain: 0 }),
    cardP([[4, -34], [14, -45], [24, -34]], WOOD.dark, T.thin, rnd, { amp: 0.3, grain: 0.4 }))
}

// the door out to the street: casing, a leaf of boards with panels and a window, a wreath
export function createDoor({ x, y, w = 110, hh = 300, seed = 31 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj door', transform: `translate(${n1(x)} ${n1(y)})` })
  out.append(cardR(-16, -8, 16, hh + 10, WOOD.walnut, T.mid, rnd), cardR(w, -8, 16, hh + 10, WOOD.walnut, T.mid, rnd),
    cardR(-24, -26, w + 48, 20, WOOD.dark, T.big, rnd), cardR(-20, -30, w + 40, 6, WOOD.oak, T.thin, rnd, { amp: 0.4 }))
  out.append(piece(rect(0, -6, w, hh + 6), '#140c08', { grain: 0.3 }))
  const leaf = g({ filter: cut(T.small) })
  leaf.append(boards(2, -4, w - 2, hh, { dir: 'v', size: w / 4, color: '#6e3c24', back: '#3a1d10', rnd, knots: 0 }))
  out.append(leaf)
  out.append(cardR(w * 0.16, 16, w * 0.68, 66, WOOD.dark, T.small, rnd),
    cardR(w * 0.16 + 6, 22, w * 0.68 - 12, 54, '#1d3150', T.hair, rnd, { amp: 0.3, grain: 0.4 }),
    card(`M${n1(w * 0.16 + 6)} 66Q${n1(w * 0.5)} 54 ${n1(w * 0.84 - 6)} 64V76H${n1(w * 0.16 + 6)}Z`, '#dfe6ee', T.hair, 0.4, [w * 0.16, 54, w * 0.68, 22]),
    cardC(w * 0.66, 34, 3, '#f0d68e', T.hair),
    cardR(w * 0.5 - 2, 22, 4, 54, CREAM, T.thin, rnd, { amp: 0.2, grain: 0.4 }), cardR(w * 0.16 + 6, 47, w * 0.68 - 12, 4, CREAM, T.thin, rnd, { amp: 0.2, grain: 0.4 }))
  out.append(raised(w * 0.13, 104, w * 0.74, 74, '#7a4429', rnd, { inset: 6 }), raised(w * 0.13, 194, w * 0.74, 90, '#7a4429', rnd, { inset: 6 }))
  out.append(cardR(w * 0.8, 170, 9, 26, BRASS, T.thin, rnd, { amp: 0.3, grain: 0.4 }), knob(w * 0.84, 182, 4.2))
  // a wreath on the door
  const wr = g({ filter: cut(T.small) }), cx = w * 0.5, cy = 140, R = 24
  for (let a = 0; a < 360; a += 20) {
    const rad = (a * Math.PI) / 180, P = []
    for (let q = 0; q < 10; q++) { const aa = (q / 10) * Math.PI * 2, rr = 8 * (q % 2 ? 0.55 : 1); P.push([cx + Math.cos(rad) * R + Math.cos(aa) * rr, cy + Math.sin(rad) * R + Math.sin(aa) * rr]) }
    wr.append(piece(poly(P), vary(a % 40 ? C.pine : C.forest, rnd, 0.05), { grain: 0.6 }))
  }
  const ber = g({ filter: cut(T.hair) })
  for (let a = 20; a < 360; a += 60) ber.append(h('circle', { cx: n1(cx + Math.cos((a * Math.PI) / 180) * R), cy: n1(cy + Math.sin((a * Math.PI) / 180) * R), r: 3, fill: BERRY }))
  out.append(wr, ber, bow(cx, cy + R - 2, 12))
  return out
}

// ---------------- the registry cabinet ----------------
const pedimentPts = (x0, x1, top, bot, rise = 44) => [[x0, bot], [x0, top + rise * 0.8], ...quadPts([x0, top + rise * 0.8], [(x0 + x1) / 2, top - rise * 0.25], [x1, top + rise * 0.8], 16).slice(1, -1), [x1, top + rise * 0.8], [x1, bot]]

// returns { g, slots: [[x, y, w, h] for each of rows x cols stamp frames], drawer, case }
export function createRegistry({ x0, x1, top, floor, caseBottom, rows = 6, cols = 6, seed = 61 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj registry' }), w = x1 - x0, cx = (x0 + x1) / 2
  const pTop = top, pBot = top + 62, cTop = pBot, cBot = caseBottom ?? floor - 128
  out.append(contact(cx, floor - 2, w * 0.55, 5, 0.6))
  // the carcass: one big piece of dark card standing off the wall
  out.append(cardR(x0 + 3, cTop - 8, w - 6, floor - cTop + 6, WOOD.dark, T.huge, rnd))
  // pediment: a walnut arch, an oak arch glued over it, a brass strip along the curve
  out.append(cardP(pedimentPts(x0 - 6, x1 + 6, pTop, pBot), WOOD.walnut, T.big, rnd, { amp: 0.7 }),
    cardP(pedimentPts(x0 + 4, x1 - 4, pTop + 8, pBot - 4, 40), WOOD.oak, T.small, rnd, { amp: 0.6 }),
    stripCard(quadPts([x0 + 10, pTop + 43], [cx, pTop + 5], [x1 - 10, pTop + 43], 18), 2.6, BRASS, T.thin, rnd, 0.3))
  // side posts, each with a little brass capital
  for (const px of [x0 - 4, x1 - 12]) out.append(cardR(px, cTop - 4, 16, floor - 22 - cTop + 4, WOOD.walnut, T.big, rnd), cardR(px + 4, cTop - 4, 5, floor - 22 - cTop + 4, WOOD.oak, T.hair, rnd, { amp: 0.4 }),
    cardR(px - 2, cTop - 10, 20, 8, BRASS, T.thin, rnd, { amp: 0.3, grain: 0.4 }))
  // the case: velvet behind, a sunken well and a ring for every stamp, the frame over it all
  const ix0 = x0 + 14, ix1 = x1 - 14, iy0 = cTop + 14, iy1 = cBot - 10
  out.append(cardR(ix0 - 2, iy0 - 2, ix1 - ix0 + 4, iy1 - iy0 + 4, VELVET, T.thin, rnd, { amp: 0.4, grain: 0.9 }))
  const slots = [], cw = (ix1 - ix0 - 8) / cols, ch = (iy1 - iy0 - 10) / rows
  const sw = Math.min(cw - 9, (ch - 8) * 0.8), sh = sw * 1.25
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = ix0 + 4 + c * cw + (cw - sw) / 2, y = iy0 + 6 + r * ch + (ch - sh) / 2
    slots.push([x, y, sw, sh])
    out.append(tilt(g({}, cardR(x - 2, y - 2, sw + 4, sh + 4, '#2a0a14', T.hair, rnd, { amp: 0.2, grain: 0.6 }),
      frameRing(x - 4.5, y - 4.5, sw + 9, sh + 9, 3, r < 2 ? BRASS : '#8f6a3a', T.thin, rnd, 0.25)), x + sw / 2, y + sh / 2, (rnd() - 0.5) * 1.6))
  }
  out.append(frameRing(x0 + 6, cTop, w - 12, cBot - cTop + 4, 10, WOOD.walnut, T.mid, rnd, 0.6),
    frameRing(ix0 - 4, iy0 - 4, ix1 - ix0 + 8, iy1 - iy0 + 8, 3.2, BRASS, T.hair, rnd, 0.3))
  for (const [bx, by, sx, sy] of [[x0 + 8, cTop + 2, 1, 1], [x1 - 8, cTop + 2, -1, 1], [x0 + 8, cBot + 2, 1, -1], [x1 - 8, cBot + 2, -1, -1]])
    out.append(cardP([[bx, by], [bx + 15 * sx, by], [bx + 7 * sx, by + 4 * sy], [bx + 4 * sx, by + 7 * sy], [bx, by + 15 * sy]], BRASS, T.thin, rnd, { amp: 0.2, grain: 0.3 }))
  // the doors' meeting stile and their knobs
  out.append(cardR(cx - 3.5, cTop + 6, 7, cBot - cTop - 6, WOOD.walnut, T.small, rnd, { amp: 0.3 }), knob(cx - 9, (cTop + cBot) / 2, 2.6), knob(cx + 9, (cTop + cBot) / 2, 2.6))
  // drawers: raised fronts with label holders and pulls; one pulled open
  const dTop = cBot + 6, dBot = floor - 22, dh = (dBot - dTop) / 2, dw = (w - 24) / 3
  let open = null
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const x = x0 + 12 + c * dw, y = dTop + r * dh
    if (r === 0 && c === 2) {
      open = [x, y, dw, dh]
      out.append(cardR(x + 2, y + 2, dw - 4, dh - 4, HOLE, null, rnd, { amp: 0.3, grain: 0.2 }), frameRing(x, y, dw, dh, 3, WOOD.walnut, T.thin, rnd, 0.4))
      continue
    }
    out.append(raised(x + 2, y + 2, dw - 4, dh - 4, WOOD.walnut, rnd, { inset: 4 }), labelHolder(x + dw / 2 - 10, y + 8, 20, 9, rnd), pull(x + dw / 2, y + dh - 14, 16, rnd))
  }
  // plinth and bun feet
  out.append(cardR(x0 - 8, floor - 24, w + 16, 14, WOOD.walnut, T.mid, rnd), cardR(x0 - 9, floor - 26, w + 18, 5, WOOD.oak, T.thin, rnd, { amp: 0.4 }))
  for (const fx of [x0 + 4, x1 - 4]) out.append(card(blob([[fx - 9, floor - 11], [fx + 9, floor - 11], [fx + 8, floor], [fx - 8, floor]]), WOOD.deep, T.small, 0.6, [fx - 9, floor - 11, 18, 11]))
  // crown and banner on top
  const crown = g({ transform: `translate(${cx} ${pTop + 6})` },
    cardP([[-16, 8], [-18, -6], [-9, 1], [0, -10], [9, 1], [18, -6], [16, 8]], BRASS, T.small, rnd, { amp: 0.3, grain: 0.4 }),
    cardR(-17, 8, 34, 5, shade(BRASS, -0.1), T.thin, rnd, { amp: 0.2, grain: 0.4 }),
    ...[-18, 0, 18].map((x) => cardC(x, x ? -7 : -11, 2.6, BRASS_LT, T.hair)),
    cardC(0, 3, 2.2, BERRY, T.hair))
  const by = pTop + 30
  const banner = g({},
    cardP([[x0 + 2, by + 4], [x0 + 20, by - 4], [x0 + 20, by + 24], [x0 + 2, by + 30], [x0 + 11, by + 17]], shade(POSTRED, -0.14), T.small, rnd, { amp: 0.4, grain: 0.5 }),
    cardP([[x1 - 2, by + 4], [x1 - 20, by - 4], [x1 - 20, by + 24], [x1 - 2, by + 30], [x1 - 11, by + 17]], shade(POSTRED, -0.14), T.small, rnd, { amp: 0.4, grain: 0.5 }),
    card(`M${x0 + 16} ${by - 6}Q${cx} ${by - 12} ${x1 - 16} ${by - 6}L${x1 - 16} ${by + 22}Q${cx} ${by + 16} ${x0 + 16} ${by + 22}Z`, POSTRED, T.mid, 0.6, [x0 + 16, by - 12, w - 32, 34]),
    text(cx, by + 13, 'Royal Stamp Registry', { size: 15.5, italic: true, fill: PAPER, len: w - 56 }))
  out.append(crown, banner)
  return { g: out, slots, drawer: open, case: [ix0, iy0, ix1, iy1] }
}

// the open drawer, pulled out towards you, with a little heap of loose stamps inside
export function createOpenDrawer([x, y, w, hh], { seed = 63 } = {}) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj drawer' }), lip = 10
  out.append(cardP([[x + 2, y + 6], [x + w - 2, y + 6], [x + w + 4, y + hh - 4], [x - 4, y + hh - 4]], '#3a2216', T.mid, rnd, { amp: 0.4 }),
    cardP([[x - 4, y + hh - 4], [x + 2, y + 6], [x + 6, y + 6], [x + 1, y + hh - 4]], WOOD.walnut, T.hair, rnd, { amp: 0.3 }),
    cardP([[x + w + 4, y + hh - 4], [x + w - 2, y + 6], [x + w - 6, y + 6], [x + w - 1, y + hh - 4]], shade(WOOD.walnut, -0.08), T.hair, rnd, { amp: 0.3 }))
  const cols = ['#b3262d', '#2f5d8a', '#2f5d3c', '#a8781e', '#55407a', '#c0582a']
  for (let i = 0; i < 9; i++) out.append(rot(x + 10 + rnd() * (w - 20), y + 14 + rnd() * (hh - 28), (rnd() - 0.5) * 50, g({ filter: cut(T.thin) }, miniStamp(11, 13, cols[i % 6], { rnd }))))
  out.append(g({ filter: cut(T.big) }, raised(x - 6, y + hh - 4, w + 12, hh * 0.7 + lip, WOOD.walnut, rnd, { inset: 4 }),
    labelHolder(x + w / 2 - 10, y + hh + 3, 20, 9, rnd), pull(x + w / 2, y + hh + hh * 0.5, 16, rnd)))
  return out
}

// ---------------- the pigeonholes ----------------
export function createPigeonholes({ x0, x1, top, floor, rows = 3, cols = 4, seed = 71 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj pigeonholes' }), w = x1 - x0, cx = (x0 + x1) / 2
  const sTop = top, sBot = top + 46, gTop = sBot, gBot = floor - 160
  out.append(contact(cx, floor - 2, w * 0.55, 5, 0.6))
  out.append(cardR(x0, gTop - 4, w, floor - gTop + 2, WOOD.dark, T.huge, rnd))
  // the sign board on the crown
  out.append(cardP([[x0 - 6, sBot + 2], [x0 - 6, sTop + 10], [x0 + 8, sTop], [x1 - 8, sTop], [x1 + 6, sTop + 10], [x1 + 6, sBot + 2]], WOOD.walnut, T.big, rnd, { amp: 0.6 }),
    cardR(x0 + 14, sTop + 9, w - 28, 30, GREEN, T.small, rnd, { amp: 0.5 }),
    frameRing(x0 + 17, sTop + 12, w - 34, 24, 1.6, BRASS, T.hair, rnd, 0.2),
    text(cx, sTop + 30, 'Incoming Mail', { size: 17, italic: true, fill: PAPER }))
  // the holes: a dark back for each, then the dividers and shelves, separate strips casting into them
  const cells = [], cw = (w - 16) / cols, chh = (gBot - gTop - 8) / rows
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = x0 + 8 + c * cw, y = gTop + 6 + r * chh
    out.append(cardR(x + 3, y + 3, cw - 6, chh - 6, '#1d110b', T.hair, rnd, { amp: 0.4, grain: 0.4 }))
    cells.push([x + 3, y + 3, cw - 6, chh - 6])
  }
  const div = g({})
  for (let c = 0; c <= cols; c++) div.append(cardR(x0 + 8 + c * cw - 3.5, gTop + 2, 7, gBot - gTop - 2, vary(WOOD.walnut, rnd, 0.03), T.small, rnd, { amp: 0.4 }))
  for (let r = 0; r <= rows; r++) {
    const y = gTop + 6 + r * chh
    div.append(cardR(x0 + 4, y - 3.5, w - 8, 7, vary(WOOD.walnut, rnd, 0.03), T.small, rnd, { amp: 0.4 }), cardR(x0 + 4, y - 4.5, w - 8, 2.6, WOOD.oak, T.hair, rnd, { amp: 0.3, grain: 0.5 }))
  }
  out.append(div)
  // the ledge, then the cupboard: a cork noticeboard on the left, a door on the right
  const ledge = gBot + 4
  out.append(cardR(x0 - 8, ledge, w + 16, 12, WOOD.walnut, T.mid, rnd), cardR(x0 - 9, ledge - 2, w + 18, 5, WOOD.oak, T.thin, rnd, { amp: 0.4 }))
  const cTop = ledge + 16, cBot = floor - 18, nbW = w * 0.5
  out.append(cardR(x0 + 10, cTop + 4, nbW, cBot - cTop - 8, WOOD.walnut, T.small, rnd), cardR(x0 + 16, cTop + 10, nbW - 12, cBot - cTop - 20, '#b98b5b', T.thin, rnd, { amp: 0.5, grain: 0.95 }))
  const nb = [x0 + 16, cTop + 10, nbW - 12, cBot - cTop - 20]
  let specks = ''
  for (let i = 0; i < 46; i++) { const sx = nb[0] + 2 + rnd() * (nb[2] - 4), sy = nb[1] + 2 + rnd() * (nb[3] - 4); specks += `M${n1(sx)} ${n1(sy)}l.6 .4` }
  out.append(line(specks, '#6f4b2c', 1.3, 0.6))
  const dx = x0 + 18 + nbW, dw = x1 - 10 - dx
  out.append(raised(dx, cTop + 4, dw, cBot - cTop - 8, WOOD.walnut, rnd, { inset: 5 }), knob(dx + 12, (cTop + cBot) / 2, 3),
    labelHolder(dx + dw / 2 - 18, cTop + 16, 36, 13, rnd), text(dx + dw / 2, cTop + 25.6, 'Parcels', { size: 8, fill: WOOD.deep, italic: true }))
  out.append(cardR(x0 - 6, floor - 20, w + 12, 12, WOOD.walnut, T.mid, rnd), cardR(x0 - 7, floor - 22, w + 14, 4, WOOD.oak, T.thin, rnd, { amp: 0.3 }))
  for (const fx of [x0 + 4, x1 - 4]) out.append(card(blob([[fx - 8, floor - 9], [fx + 8, floor - 9], [fx + 7, floor], [fx - 7, floor]]), WOOD.deep, T.small, 0.6, [fx - 8, floor - 9, 16, 9]))
  // brass number plates under each hole
  cells.forEach(([x, y, cw2, ch2], i) => out.append(tilt(g({}, cardR(x + cw2 / 2 - 9, y + ch2 - 1, 18, 11, BRASS, T.thin, rnd, { amp: 0.3, grain: 0.4 }),
    text(x + cw2 / 2, y + ch2 + 7.4, String(i + 1), { size: 8.5, weight: 600, fill: WOOD.deep })), x + cw2 / 2, y + ch2 + 4, (rnd() - 0.5) * 4)))
  return { g: out, cells, ledge, noticeboard: nb }
}

// what's lying in a pigeonhole: k = which kind of clutter
export function holeClutter([x, y, w, hh], k, rnd) {
  const out = g({}), base = y + hh
  if (k === 0) { // a few letters standing on end, one leaning out
    for (let i = 0; i < 3; i++) {
      const lh = hh * (0.55 + i * 0.06)
      out.append(rot(x + 12 + i * 8, base - 1, -8 + i * 6, g({ filter: cut(T.small), transform: `translate(0 ${n1(-lh / 2)}) rotate(-90)` },
        letterFace({ w: lh, hh: 15, rnd, stampInk: ['#2f5d8a', POSTRED, '#2f5d3c'][i] }))))
    }
  } else if (k === 1) { // a small parcel
    out.append(g({ filter: cut(T.small) }, at(x + w * 0.45, base - 1, parcel({ w: w * 0.5, hh: hh * 0.4, top: 6, rnd, label: false }))))
  } else if (k === 2) { // a bundle of letters tied with string, lying flat
    for (let i = 0; i < 4; i++) out.append(at(x + w * 0.5 + (rnd() - 0.5) * 3, base - 4 - i * 4, cardR(-w * 0.34, -4, w * 0.68, 4, ['#f3e7cf', '#e8dcc2', '#efe0c0', '#f6eedb'][i], T.thin, rnd, { amp: 0.3, grain: 0.4 })))
    out.append(stripCard([[x + w * 0.42, base - 21], [x + w * 0.42, base - 1]], 1.4, '#c9a46a', T.hair, rnd))
  } else if (k === 3) { // a rolled scroll tied with ribbon
    out.append(at(x + w * 0.5, base - 7, cardR(-w * 0.32, -6, w * 0.64, 12, '#efe2c4', T.small, rnd, { amp: 0.3, grain: 0.5 }),
      card(`M${n1(w * 0.32 - 2.5)} -6a2.5 6 0 1 0 0 12a2.5 6 0 1 0 0 -12Z`, '#d8c8a4', T.hair, 0.4, [w * 0.32 - 5, -6, 5, 12]),
      cardR(-2, -6.5, 4, 13, BERRY, T.hair, rnd, { amp: 0.2, grain: 0.4 })))
  }
  return out
}

// the bell: a brass skirt, a darker lip, a clapper, a red bow
export function bell(s = 1) {
  const rnd = seeded(77)
  return g({ transform: `scale(${s})` },
    stripCard([[0, -34], [0, -20]], 1.4, '#3a2a1a', T.hair, rnd),
    card('M-14 6Q-14 -20 0 -20Q14 -20 14 6L18 10L-18 10Z', BRASS, T.small, 0.5, [-18, -20, 36, 30]),
    card('M-8 2Q-8 -15 -1 -16Q-4 -8 -3 2Z', BRASS_LT, T.hair, 0.3, [-8, -16, 7, 18]),
    cardR(-18, 7, 36, 4, shade(BRASS, -0.14), T.hair, rnd, { amp: 0.2, grain: 0.3 }),
    cardC(0, 13, 3.6, shade(BRASS, -0.2), T.hair),
    cardC(0, -21, 3, shade(BRASS, -0.15), T.hair),
    bow(0, -24, 10))
}

// noticeboard contents
export function notes([x, y, w, hh], rnd) {
  const out = g({})
  const pin = (px, py, c = BERRY) => cardC(px, py, 2, c, T.hair, 0.2)
  out.append(rot(x + w * 0.3, y + hh * 0.36, -4, cardR(-w * 0.25, -hh * 0.3, w * 0.5, hh * 0.56, '#f6efdc', T.thin, rnd, { amp: 0.4, grain: 0.4 }),
    text(0, -hh * 0.12, 'Last post', { size: 9.5, family: HAND, fill: '#2e2a3a', weight: 700 }), text(0, hh * 0.02, 'Christmas', { size: 9, family: HAND, fill: '#2e2a3a', weight: 700 }),
    text(0, hh * 0.15, 'Eve!', { size: 9, family: HAND, fill: BERRY, weight: 700 }), pin(0, -hh * 0.26)))
  out.append(rot(x + w * 0.76, y + hh * 0.32, 5, g({ filter: cut(T.thin) }, postcard({ w: w * 0.36, hh: hh * 0.5, tone: '#2b3f63', rnd })), pin(0, -hh * 0.46, BRASS)))
  out.append(rot(x + w * 0.7, y + hh * 0.8, -3, cardR(-w * 0.2, -hh * 0.12, w * 0.4, hh * 0.22, '#fbe7a6', T.thin, rnd, { amp: 0.3, grain: 0.3 }),
    line(`M${n1(-w * 0.15)} ${n1(-hh * 0.03)}l${n1(w * 0.3)} 0M${n1(-w * 0.15)} ${n1(hh * 0.04)}l${n1(w * 0.22)} 0`, '#6a5a3a', 0.8, 0.6), pin(0, -hh * 0.1, '#2f5d8a')))
  out.append(rot(x + w * 0.24, y + hh * 0.8, 8, g({ filter: cut(T.thin) }, miniStamp(14, 17, '#2f5d3c', { rnd })), pin(0, -7, BRASS)))
  return out
}

// ---------------- the postcard stand ----------------
export function createPostcardStand({ x0, x1, top, floor, rows = 4, cols = 3, seed = 81 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj postcard-stand' }), w = x1 - x0, cx = (x0 + x1) / 2
  const pTop = top, pBot = top + 54, uw = 13, bTop = pBot, bBot = floor - 30
  out.append(contact(cx, floor - 2, w * 0.56, 5, 0.6))
  // the back board, then the uprights standing in front of it
  out.append(cardR(x0 + uw - 4, bTop - 2, w - 2 * uw + 8, bBot - bTop + 4, '#5b2530', T.huge, rnd, { grain: 0.9 }))
  for (const ux of [x0, x1 - uw]) out.append(cardR(ux, bTop - 4, uw, floor - bTop + 4, WOOD.walnut, T.big, rnd), cardR(ux + 3, bTop - 4, 4, floor - bTop + 4, WOOD.oak, T.hair, rnd, { amp: 0.3 }))
  // crown: an arched green board, a brass strip along its curve, the sign lettering, holly
  out.append(cardP(pedimentPts(x0 + 2, x1 - 2, pTop, pBot + 2, 36), GREEN, T.big, rnd, { amp: 0.6 }),
    stripCard(quadPts([x0 + 11, pTop + 30], [cx, pTop + 2], [x1 - 11, pTop + 30], 18), 2.4, BRASS, T.thin, rnd, 0.3))
  out.append(text(cx, pTop + 32, 'Postcard', { size: 16, italic: true, fill: PAPER }), text(cx, pTop + 47, 'Gallery', { size: 12.5, italic: true, fill: '#e9cf8f', spacing: 1.5 }))
  for (const ux of [x0 + uw / 2, x1 - uw / 2]) out.append(cardC(ux, bTop - 8, 7, BRASS, T.small), cardC(ux - 1.6, bTop - 9.6, 3.4, BRASS_LT, T.hair))
  out.append(createHolly({ x: x0 + 22, y: pTop + 22, size: 16, rotation: -20, depth: T.small, seed: seed + 1 }))
  // feet
  for (const fx of [x0 - 10, x1 - 18]) out.append(cardR(fx, floor - 9, 28, 9, WOOD.deep, T.mid, rnd, { amp: 0.4 }))
  // ledges: a walnut rail with an oak lip on top, painted over the cards' feet
  const ledges = [], rh = (bBot - bTop - 12) / rows, ledgeG = g({})
  for (let r = 0; r < rows; r++) {
    const y = bTop + 12 + (r + 1) * rh
    ledges.push(y)
    ledgeG.append(cardP([[x0 + uw - 2, y - 3], [x1 - uw + 2, y - 3], [x1 - uw + 4, y + 7], [x0 + uw - 4, y + 7]], vary(WOOD.walnut, rnd, 0.03), T.mid, rnd, { amp: 0.5 }),
      cardR(x0 + uw - 3, y - 6, w - 2 * uw + 6, 4, WOOD.oak, T.thin, rnd, { amp: 0.3 }))
  }
  const slots = [], sw = (w - 2 * uw - 16) / cols
  ledges.forEach((y, r) => { for (let c = 0; c < cols; c++) slots.push({ x: x0 + uw + 8 + sw * (c + 0.5), y: y - 3, row: r, col: c }) })
  return { g: out, ledgeG, slots, ledges, sw, rh }
}

// ---------------- counters, the desk, the post box ----------------
export function createBrowsingCounter({ x0, x1, topY, floor, seed = 91 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj counter' }), cx = (x0 + x1) / 2
  out.append(contact(cx, floor - 2, (x1 - x0) * 0.54, 5, 0.6))
  out.append(cardR(x0 + 10, topY + 12, x1 - x0 - 20, floor - topY - 24, WOOD.walnut, T.huge, rnd))
  const n = 2, pw = (x1 - x0 - 40) / n
  for (let i = 0; i < n; i++) out.append(raised(x0 + 20 + i * pw + 4, topY + 26, pw - 8, floor - topY - 56, WOOD.walnut, rnd))
  out.append(cardR(x0 + 4, floor - 14, x1 - x0 - 8, 14, WOOD.deep, T.mid, rnd))
  out.append(cardP([[x0 + 2, topY - 6], [x1 - 2, topY - 6], [x1 + 2, topY + 2], [x0 - 2, topY + 2]], shade(WOOD.oak, 0.05), T.small, rnd, { amp: 0.5 }),
    cardR(x0 - 3, topY + 1, x1 - x0 + 6, 13, WOOD.oak, T.big, rnd, { amp: 0.6 }))
  out.append(labelHolder(cx - 36, topY + 30, 72, 18, rnd), text(cx, topY + 43, 'Postcards · 1d', { size: 9.5, fill: WOOD.deep, italic: true }))
  return out
}

// on the browsing counter: two stacks of postcards and a fan of envelopes
export function counterThings({ x0, x1, topY, seed = 92, tones }) {
  const rnd = seeded(seed), out = g({})
  const stack = (x, n, tone) => {
    const s = g({})
    s.append(contact(x, topY + 1, 28, 2.4))
    for (let i = 0; i < n; i++) s.append(rot(x + (rnd() - 0.5) * 3, topY + 1 - i * 2.4, (rnd() - 0.5) * 4, cardR(-24, -2.6, 48, 2.6, i === n - 1 ? tone : vary(PAPER, rnd, 0.04), T.hair, rnd, { amp: 0.2, grain: 0.3 })))
    s.append(rot(x, topY - n * 2.4 - 1, (rnd() - 0.5) * 6, g({ filter: cut(T.thin), transform: 'scale(1 0.32)' }, postcard({ w: 50, hh: 34, tone, rnd }))))
    s.append(stripCard([[x - 4, topY + 1], [x - 4, topY - n * 2.4 - 4]], 1.2, '#c9a46a', T.hair, rnd))
    return s
  }
  out.append(stack(x0 + 52, 7, tones[0]), stack(x0 + 128, 5, tones[1]))
  out.append(contact(x1 - 56, topY, 30, 2.4))
  for (let i = 0; i < 4; i++) out.append(rot(x1 - 70 + i * 9, topY - 10 - i, -18 + i * 10, g({ filter: cut(T.small) }, envelope({ w: 46, hh: 30, rnd, seal: i === 3 ? BERRY : null, color: ['#f3e7cf', '#e5d3ad', '#f6eedb', '#efdcb8'][i] }))))
  return out
}

export function createDesk({ x0, x1, topY, floor, seed = 101 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj desk' }), w = x1 - x0, cx = (x0 + x1) / 2
  const top0 = topY - 22, lipB = topY + 16, ped = 188, kTop = lipB, kBot = floor - 14
  const kx0 = x0 + 12 + ped + 10, kx1 = x1 - 12 - ped - 10, cd = 44
  out.append(contact(cx, floor - 1, w * 0.52, 6, 0.65))
  // the kneehole's back panel, deep under the top; the pedestals stand in front of it
  out.append(cardR(kx0 - 14, kTop, kx1 - kx0 + 28, kBot - kTop + 6, '#24150d', T.mid, rnd))
  // the pedestals: each its own carcass, plinth and three drawers
  for (const px of [x0 + 12, x1 - 12 - ped]) {
    out.append(cardR(px, kTop - 4, ped, kBot - kTop + 6, WOOD.walnut, T.huge, rnd))
    const dh = (kBot - kTop - 12) / 3
    for (let i = 0; i < 3; i++) {
      const y = kTop + 6 + i * dh
      out.append(raised(px + 8, y + 3, ped - 16, dh - 6, WOOD.walnut, rnd, { inset: 6 }), pull(px + ped / 2, y + dh / 2 + 2, 26, rnd))
    }
    out.append(cardR(px - 4, kBot, ped + 8, floor - kBot, WOOD.deep, T.mid, rnd), cardR(px - 5, kBot - 2, ped + 10, 4, WOOD.oak, T.thin, rnd, { amp: 0.3 }))
  }
  // the centre drawer hung under the top, with its brass plaque
  out.append(cardR(kx0 - 8, kTop - 4, kx1 - kx0 + 16, cd + 14, WOOD.walnut, T.big, rnd), raised(kx0, kTop + 4, kx1 - kx0, cd, WOOD.walnut, rnd, { inset: 6 }))
  out.append(cardR(cx - 56, kTop + 12, 112, 26, BRASS, T.small, rnd, { amp: 0.3, grain: 0.4 }), frameRing(cx - 52, kTop + 15, 104, 20, 1.2, shade(BRASS, -0.22), T.hair, rnd, 0.2),
    text(cx, kTop + 30, 'Dispatch', { size: 15, italic: true, fill: WOOD.deep, weight: 600 }))
  // the top: its surface seen from just above, a thick front edge glued over it
  out.append(cardP([[x0 + 14, top0], [x1 - 14, top0], [x1, topY + 1], [x0, topY + 1]], '#8a5434', T.small, rnd, { amp: 0.6 }))
  out.append(marks(x0 + 30, top0 + 2, x1 - 30, topY - 2, 'h', rnd, '#6a3d24', 9, 0.3))
  out.append(cardP([[898, top0 + 3], [990, top0 + 3], [996, topY - 2], [892, topY - 2]].map(([px, py]) => [px - 800 + cx, py]), '#2f4a3a', T.hair, rnd, { amp: 0.3, grain: 0.7 }))
  out.append(cardR(x0, topY, w, lipB - topY, '#6e3f26', T.big, rnd, { amp: 0.6 }), cardR(x0 - 1, topY - 1, w + 2, 4, shade('#8a5434', 0.06), T.hair, rnd, { amp: 0.3 }))
  out.append(createHolly({ x: x1 - 26, y: topY - 2, size: 22, rotation: 160, depth: T.small, seed: seed + 3 }))
  return { g: out, top0 }
}

// a banker's lamp: brass foot, stem and arm, a green shade lined with warm light
export function lamp(x, y) {
  const rnd = seeded(Math.round(x))
  return g({ transform: `translate(${x} ${y})` },
    card('M-30 0Q-30 -10 -20 -12L20 -12Q30 -10 30 0Z', BRASS, T.small, 0.5, [-30, -12, 60, 12]),
    card('M-24 -3Q-23 -9 -16 -10L-6 -10Q-12 -8 -14 -3Z', BRASS_LT, T.hair, 0.3, [-24, -10, 18, 7]),
    cardR(-4, -84, 8, 74, shade(BRASS, -0.05), T.thin, rnd, { amp: 0.3, grain: 0.4 }),
    cardR(-3, -84, 2.6, 74, BRASS_LT, T.hair, rnd, { amp: 0.15, grain: 0.3 }),
    cardP([[-6, -82], [6, -82], [8, -90], [-8, -90]], BRASS, T.thin, rnd, { amp: 0.2, grain: 0.4 }),
    stripCard(quadPts([0, -90], [0, -106], [-6, -110], 6), 3, BRASS, T.thin, rnd, 0.3),
    card('M-52 -96Q-50 -120 -6 -124Q38 -120 40 -96Q-6 -90 -52 -96Z', '#1f6b4a', T.small, 0.5, [-52, -124, 92, 34]),
    card('M-44 -100Q-42 -115 -6 -118Q30 -115 33 -100Q-6 -96 -44 -100Z', '#2f8a5f', T.hair, 0.4, [-44, -118, 77, 22]),
    card('M-52 -96Q-6 -90 40 -96L40 -92Q-6 -86 -52 -92Z', '#ffe3a1', T.hair, 0, [-52, -96, 92, 10]),
    stripCard([[32, -70], [32, -48]], 1, '#a88445', T.hair, rnd), cardC(32, -46, 2.4, BRASS, T.hair))
}

// the stamp book lying open on the desk: red leather cover, two pages of sleeves
export function openAlbum({ w = 116, hh = 26, rnd = Math.random }) {
  const out = g({}), lw = w / 2
  out.append(contact(0, 1, lw + 6, 2.6))
  out.append(cardP([[-lw - 6, 2], [-lw + 4, -hh - 3], [lw - 4, -hh - 3], [lw + 6, 2]], '#6f121c', T.thin, rnd, { amp: 0.4, grain: 0.7 }))
  out.append(cardP([[-lw - 3, 0], [-lw + 6, -hh], [-2, -hh + 2], [-2, 1]], '#f4ecd9', T.thin, rnd, { amp: 0.3, grain: 0.5 }),
    cardP([[lw + 3, 0], [lw - 6, -hh], [2, -hh + 2], [2, 1]], '#efe6d0', T.thin, rnd, { amp: 0.3, grain: 0.5 }))
  const cols = ['#b3262d', '#2f5d8a', '#2f5d3c', '#a8781e', '#55407a', '#c0582a'], sl = g({ filter: cut(T.hair) })
  for (let side = -1; side <= 1; side += 2) for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const u = (c + 0.5) / 3, v = (r + 0.5) / 2, yy = -hh + 2 + v * (hh - 2), inset = (1 - v) * 9
    const xx = side * (4 + inset * 0.3 + u * (lw - 8 - inset)), sw = 10 - (1 - v) * 1.5, sh = 6 + v * 3
    sl.append(h('rect', { x: n1(xx - sw / 2), y: n1(yy - sh / 2), width: n1(sw), height: n1(sh), fill: (r + c + side) % 4 === 0 ? '#e6dcc4' : cols[(r * 3 + c + (side > 0 ? 3 : 0)) % 6] }))
  }
  out.append(sl, line(`M0 1L0 ${-hh + 2}`, '#b6aa8c', 1.2))
  return out
}

export function dateStamp() {
  const rnd = seeded(5)
  return g({}, contact(0, 0, 14, 2),
    cardP([[-12, 0], [-12, -8], [12, -8], [12, 0]], '#3a2418', T.thin, rnd, { amp: 0.2, grain: 0.6 }), cardR(-14, -11, 28, 4, '#25150d', T.thin, rnd, { amp: 0.2, grain: 0.5 }),
    cardP([[-4, -11], [-3, -26], [3, -26], [4, -11]], WOOD.oak, T.thin, rnd, { amp: 0.2, grain: 0.7 }),
    card('M-8 -26Q-8 -40 0 -40Q8 -40 8 -26Z', '#8a2a2a', T.thin, 0.6, [-8, -40, 16, 14]), card('M-5 -28Q-5 -36 -1 -38Q-2 -32 -2 -28Z', '#a83a36', T.hair, 0.4, [-5, -38, 4, 10]))
}
export function inkPad() {
  const rnd = seeded(6)
  return g({}, contact(0, 0, 17, 1.8), cardP([[-16, 0], [-14, -7], [14, -7], [16, 0]], '#2a2a3a', T.thin, rnd, { amp: 0.2, grain: 0.5 }), cardP([[-12, -6], [-10, -9], [10, -9], [12, -6]], '#7a1f2a', T.hair, rnd, { amp: 0.2, grain: 0.4 }))
}
export function letterTray({ w = 96, rnd = Math.random }) {
  const out = g({})
  out.append(contact(0, 0, w * 0.52, 2.4))
  for (const [y, n] of [[0, 4], [-30, 3]]) {
    for (let i = 0; i < n; i++) out.append(rot(-w * 0.05 + i * 4, y - 12 - i * 1.2, -3 + i * 2, g({ filter: cut(T.thin), transform: 'scale(1 0.7)' }, letterFace({ w: w * 0.8, hh: 30, rnd, stampInk: ['#2f5d8a', POSTRED, '#2f5d3c', '#a8781e'][i] }))))
    out.append(cardP([[-w / 2, y], [-w / 2 + 3, y - 14], [w / 2 - 3, y - 14], [w / 2, y]], WOOD.oak, T.small, rnd, { amp: 0.4 }), cardR(-w / 2 + 3, y - 15, w - 6, 3, shade(WOOD.oak, 0.08), T.hair, rnd, { amp: 0.2 }))
  }
  out.append(cardR(-w / 2 + 4, -30, 5, 30, WOOD.walnut, T.thin, rnd, { amp: 0.3 }), cardR(w / 2 - 9, -30, 5, 30, WOOD.walnut, T.thin, rnd, { amp: 0.3 }))
  out.append(labelHolder(-18, -9.5, 36, 7.5, rnd), text(0, -3.9, 'OUTGOING', { size: 5, weight: 600, fill: WOOD.deep, spacing: 0.6 }))
  return out
}
export function letterStack({ rnd = Math.random }) {
  const out = g({}), cols = ['#f3e7cf', '#e5d3ad', '#f6eedb', '#efdcb8', '#f3e7cf', '#e9dcc2', '#f6eedb']
  out.append(contact(0, 0, 30, 2.2))
  cols.forEach((c, i) => out.append(rot((rnd() - 0.5) * 4, -i * 4.2, (rnd() - 0.5) * 5, cardR(-28, -4.2, 56, 4.2, c, T.hair, rnd, { amp: 0.2, grain: 0.4 }))))
  out.append(stripCard([[-4, 0], [-4, -30]], 1.4, '#c9a46a', T.hair, rnd), stripCard([[-28, -14], [28, -14]], 1.4, '#c9a46a', T.hair, rnd))
  out.append(line('M-4 -30c-6 -6 -10 -1 0 0c6 -6 10 -1 0 0', '#c9a46a', 1.3))
  return out
}
export function inkAndQuill() {
  const rnd = seeded(8)
  return g({}, contact(0, 0, 14, 2),
    card('M-13 0Q-15 -16 -9 -20L-6 -26L6 -26L9 -20Q15 -16 13 0Z', '#18223a', T.thin, 0.5, [-15, -26, 30, 26]),
    card('M-10 -3Q-12 -14 -7 -18L-6 -4Z', '#2c3a58', T.hair, 0.4, [-12, -18, 6, 15]),
    cardR(-7, -31, 14, 6, '#3a2418', T.thin, rnd, { amp: 0.2, grain: 0.5 }),
    card('M2 -28Q10 -60 30 -86Q26 -62 6 -30Z', '#f4efe4', T.thin, 0.4, [2, -86, 28, 58]),
    card('M2 -28Q16 -56 30 -86Q20 -56 4 -30Z', '#dcd4c2', T.hair, 0.3, [2, -86, 28, 58]))
}
export function mug() {
  const rnd = seeded(9)
  return g({}, contact(0, 0, 16, 2.2),
    card('M14 -22Q24 -22 24 -14Q24 -6 13 -6L13 -10Q20 -10 20 -14Q20 -18 14 -18Z', '#8f1e28', T.thin, 0.5, [13, -22, 11, 16]),
    cardP([[-13, 0], [-14, -28], [14, -28], [13, 0]], '#a8242f', T.thin, rnd, { amp: 0.3, grain: 0.6 }),
    h('ellipse', { cx: 0, cy: -28, rx: 14, ry: 3.4, fill: '#5a2f1e' }), h('ellipse', { cx: -3, cy: -28.6, rx: 7, ry: 1.6, fill: '#f6eee0' }),
    card('M-3 -18L-2 -14L-6 -16L-6 -12L-3 -13L-2 -9L-1 -13L2 -12L2 -16L-1 -14Z', '#fbf3e4', T.hair, 0.3, [-6, -18, 8, 9]))
}
export function waxSeal() {
  const rnd = seeded(10)
  return g({}, cardP([[-18, -2], [16, -6], [17, -2], [-17, 2]], BERRY, T.thin, rnd, { amp: 0.2, grain: 0.5 }), cardP([[16, -6], [22, -7], [22, -3], [17, -2]], '#5a1018', T.hair, rnd, { amp: 0.2, grain: 0.4 }),
    card(blob([[-26, 0], [-24, -8], [-16, -10], [-10, -6], [-12, 2], [-20, 4]]), '#8f1a24', T.thin, 0.4, [-26, -10, 16, 14]), cardC(-18, -3, 3, '#7a1520', T.hair, 0.3))
}
export function twineSpool() {
  const rnd = seeded(11)
  return g({}, cardR(-10, -16, 20, 16, '#d9c39a', T.thin, rnd, { amp: 0.3, grain: 0.6 }), cardR(-12, -18, 24, 3, WOOD.oak, T.thin, rnd, { amp: 0.2 }), cardR(-12, -1, 24, 3, WOOD.oak, T.thin, rnd, { amp: 0.2 }),
    line('M-10 -13L10 -12M-10 -9L10 -8M-10 -5L10 -4', '#b49a6c', 0.8, 0.8), line('M10 -6Q22 -2 30 2', '#d9c39a', 1.2))
}

// the pillar box: plinth, body, a darker strip down its shaded side, cap bands, mouth, door, plate
export function createPostBox({ x, floor, hh = 222, r = 46, seed = 111 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj post-box' }), top = floor - hh, cap = top + r * 0.72
  out.append(contact(x, floor - 1, r + 14, 4, 0.6))
  out.append(cardR(x - r - 8, floor - 22, 2 * r + 16, 22, '#2a1a1a', T.mid, rnd, { amp: 0.5, grain: 0.6 }), cardR(x - r - 9, floor - 24, 2 * r + 18, 4, '#3a2626', T.thin, rnd, { amp: 0.3 }))
  out.append(card(`M${x - r} ${floor - 20}L${x - r} ${cap}Q${x - r} ${top + 6} ${x} ${top + 4}Q${x + r} ${top + 6} ${x + r} ${cap}L${x + r} ${floor - 20}Z`, POSTRED, T.small, 0.85, [x - r, top, 2 * r, hh]))
  out.append(cardR(x + r * 0.5, cap + 8, r * 0.5, floor - 28 - cap - 8, shade(POSTRED, -0.1), T.hair, rnd, { amp: 0.4, grain: 0.7 }),
    cardR(x - r * 0.62, cap + 8, r * 0.22, floor - 28 - cap - 8, shade(POSTRED, 0.05), T.hair, rnd, { amp: 0.3, grain: 0.7 }))
  out.append(card(`M${x - r * 0.8} ${cap - 2}Q${x - r * 0.7} ${top + 12} ${x} ${top + 10}Q${x + r * 0.7} ${top + 12} ${x + r * 0.8} ${cap - 2}Z`, shade(POSTRED, 0.04), T.hair, 0.7, [x - r * 0.8, top + 10, r * 1.6, cap - top - 12]))
  out.append(cardR(x - r - 4, cap, 2 * r + 8, 11, shade(POSTRED, -0.05), T.small, rnd, { amp: 0.4 }), cardR(x - r - 2, cap + 62, 2 * r + 4, 7, shade(POSTRED, -0.08), T.thin, rnd, { amp: 0.4 }))
  const sy = cap + 32
  out.append(cardR(x - 26, sy - 5, 52, 10, '#140a0a', T.hair, rnd, { amp: 0.3, grain: 0.2 }),
    card(`M${x - 31} ${sy - 6}Q${x} ${sy - 15} ${x + 31} ${sy - 6}L${x + 31} ${sy - 3}L${x - 31} ${sy - 3}Z`, shade(POSTRED, 0.05), T.thin, 0.5, [x - 31, sy - 15, 62, 12]))
  out.append(cardR(x - r * 0.66, cap + 76, r * 1.32, floor - 34 - cap - 76, shade(POSTRED, -0.03), T.hair, rnd, { amp: 0.4, grain: 0.6 }))
  out.append(cardR(x - 22, cap + 86, 44, 32, '#efe2c4', T.thin, rnd, { amp: 0.3, grain: 0.5 }), text(x, cap + 97, 'LETTERS', { size: 6.5, weight: 600, fill: '#2a1a1a', spacing: 1 }),
    line(`M${x - 16} ${cap + 104}l32 0M${x - 16} ${cap + 109}l24 0M${x - 16} ${cap + 114}l28 0`, '#4a3a2a', 0.8, 0.6))
  out.append(createStar({ x, y: cap + 140, size: 10, color: BRASS, faceted: true, depth: T.thin, seed: seed + 2 }), text(x, cap + 166, 'POST', { size: 11, weight: 600, fill: '#e9cf8f', spacing: 2 }))
  out.append(cardC(x, top + 4, 4, shade(POSTRED, -0.04), T.thin))
  out.append(createHolly({ x: x + 12, y: top + 16, size: 16, rotation: 20, depth: T.small, seed: seed + 4 }), bow(x - 10, top + 18, 11))
  return { g: out, slot: [x, sy], bounds: [x - r - 8, top, x + r + 8, floor] }
}

// a mail sack slumped against the parcels, letters spilling from its mouth
export function mailSack({ rnd = Math.random }) {
  const out = g({})
  out.append(contact(0, -1, 44, 3.4))
  out.append(card(blob([[-40, 0], [-44, -30], [-34, -62], [-14, -74], [6, -70], [20, -78], [30, -64], [40, -36], [42, 0]]), '#9a8a68', T.small, 0.9, [-44, -78, 86, 78]))
  out.append(card(blob([[16, -2], [26, -40], [24, -62], [36, -40], [40, -2]]), '#86775a', T.hair, 0.8, [16, -62, 24, 60]),
    card(blob([[-30, -4], [-34, -30], [-24, -56], [-22, -30], [-18, -4]]), '#a99a78', T.hair, 0.8, [-34, -56, 16, 52]))
  out.append(stripCard(quadPts([-14, -73], [0, -80], [20, -77], 8), 2.6, '#6a5a3e', T.hair, rnd))
  out.append(text(0, -26, 'MAIL', { size: 13, weight: 600, fill: '#4a3a28', spacing: 2, op: 0.7 }))
  for (let i = 0; i < 4; i++) out.append(rot(-12 + i * 9, -76 - (i % 2) * 4, -28 + i * 18, g({ filter: cut(T.thin) }, envelope({ w: 26, hh: 17, rnd, seal: i === 1 ? BERRY : null, color: ['#f3e7cf', '#e5d3ad', '#f6eedb', '#efdcb8'][i] }))))
  return out
}

// a hanging lantern on a chain of little links (the chain runs up off the top of the stage)
export function hangingLantern(len = 140) {
  const rnd = seeded(len), out = g({})
  const chain = g({ filter: cut(T.hair) })
  for (let y = -len, i = 0; y < -40; y += 6, i++) chain.append(h('ellipse', { cx: 0, cy: n1(y + 3), rx: i % 2 ? 1 : 2.4, ry: 3.6, fill: 'none', stroke: '#2a2018', 'stroke-width': 1.3 }))
  out.append(chain)
  out.append(card(blob([[-14, -28], [-8, -38], [0, -43], [9, -38], [15, -28], [0, -31]]), WOOD.dark, T.thin, 0.4, [-14, -43, 29, 15]),
    cardP([[-10, -36], [10, -36], [16, -26], [-16, -26]], WOOD.dark, T.thin, rnd, { amp: 0.3, grain: 0.5 }),
    cardP([[-14, -26], [14, -26], [12, 14], [-12, 14]], '#2c1d14', T.thin, rnd, { amp: 0.3, grain: 0.4 }),
    cardP([[-10.5, -23], [10.5, -23], [9, 11], [-9, 11]], '#f0b55c', T.hair, rnd, { amp: 0.2, grain: 0.2 }),
    cardP([[-7, -19], [7, -19], [6, 7], [-6, 7]], '#fde6a8', T.hair, rnd, { amp: 0.2, grain: 0 }),
    stripCard([[-12.5, -7], [12.5, -7]], 2.2, WOOD.dark, T.hair, rnd), stripCard([[0, -23], [0, 11]], 2, WOOD.dark, T.hair, rnd),
    cardP([[-16, 13], [16, 13], [10, 22], [-10, 22]], WOOD.dark, T.thin, rnd, { amp: 0.3, grain: 0.5 }),
    cardC(0, 25, 3, WOOD.dark, T.hair))
  return out
}

// a hanging sign on two chains: a dark backing board, the painted board on it, a brass border
export function hangingSign(w, label, { color = GREEN, len = 120, size = 17 } = {}) {
  const rnd = seeded(w), chain = g({ filter: cut(T.hair) })
  for (const cx of [-w * 0.36, w * 0.36]) for (let y = -len, i = 0; y < -2; y += 6, i++) chain.append(h('ellipse', { cx: n1(cx), cy: n1(y + 3), rx: i % 2 ? 0.9 : 2, ry: 3.4, fill: 'none', stroke: '#2a2018', 'stroke-width': 1.2 }))
  const board = (dx, dy, ww, col, sh) => card(`M${n1(-ww / 2 + dx)} ${n1(dy)}L${n1(ww / 2 + dx)} ${n1(dy)}L${n1(ww / 2 + dx)} ${n1(dy + 26)}Q${n1(dx)} ${n1(dy + 40)} ${n1(-ww / 2 + dx)} ${n1(dy + 26)}Z`, col, sh, 0.7, [-ww / 2 + dx, dy, ww, 40])
  return g({}, chain,
    board(0, -3, w + 8, shade(color, -0.16), T.mid),
    board(0, 0, w, color, T.thin),
    ringCard(`M${n1(-w / 2 + 4)} 4L${n1(w / 2 - 4)} 4L${n1(w / 2 - 4)} 24Q0 36 ${n1(-w / 2 + 4)} 24Z` + `M${n1(-w / 2 + 6)} 6L${n1(w / 2 - 6)} 6L${n1(w / 2 - 6)} 22.6Q0 33.6 ${n1(-w / 2 + 6)} 22.6Z`, BRASS, T.hair, 0.3, [-w / 2, 4, w, 32]),
    text(0, 21, label, { size, italic: true, fill: PAPER }))
}

// the tree's pot: a red tub with brass bands
export function tub(x, y) {
  const rnd = seeded(Math.round(x))
  return g({}, contact(x, y + 20, 40, 3.4),
    cardP([[x - 32, y - 4], [x + 32, y - 4], [x + 26, y + 20], [x - 26, y + 20]], '#8a2430', T.big, rnd, { amp: 0.4 }),
    cardP([[x + 12, y - 2], [x + 30, y - 2], [x + 25, y + 19], [x + 10, y + 19]], '#73202a', T.hair, rnd, { amp: 0.3 }),
    cardR(x - 36, y - 9, 72, 7, BRASS, T.small, rnd, { amp: 0.4, grain: 0.4 }),
    cardR(x - 29, y + 11, 58, 3.4, shade(BRASS, -0.08), T.hair, rnd, { amp: 0.3, grain: 0.4 }))
}
