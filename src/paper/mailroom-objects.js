// The cut-paper pieces of the post office: panelled walls, the arched window, the stamp registry,
// pigeonholes, postcard stand, counters, desk and everything lying on it. Same rules as objects.js:
// each create*() returns an SVG <g>, every piece is coloured card with grain and a cut shadow.
import { C, h, piece, poly, blob, jitter, waver, lerp, shade, vary, cut, seeded, n1, pt } from './paper'
import { createHolly, createStar } from './objects'

export const WOOD = { honey: '#a2683b', oak: '#865433', walnut: '#5a3621', dark: '#3d2416', deep: '#26150c' }
export const GREEN = '#2e4a3b', BERRY = '#a3242f', POSTRED = '#a52a33', BRASS = '#c99a45', PAPER = '#f1e4c8', VELVET = '#52182a'
export const T = {
  thin: { blur: 1.4, dist: 1, opacity: 0.42 },
  small: { blur: 2.2, dist: 1.8, opacity: 0.44 },
  mid: { blur: 4, dist: 3, opacity: 0.46 },
  big: { blur: 7, dist: 5.5, opacity: 0.5 },
  huge: { blur: 12, dist: 9, opacity: 0.55 },
}
const SERIF = 'Fraunces, Georgia, serif', HAND = 'Caveat, cursive'

const g = (attrs, ...kids) => h('g', attrs, ...kids)
const at = (x, y, ...kids) => h('g', { transform: `translate(${n1(x)} ${n1(y)})` }, ...kids)
const rot = (x, y, deg, ...kids) => h('g', { transform: `translate(${n1(x)} ${n1(y)}) rotate(${n1(deg)})` }, ...kids)
const rect = (x, y, w, hh) => poly([[x, y], [x + w, y], [x + w, y + hh], [x, y + hh]])
const line = (d, stroke, w = 1, op = 1, extra = {}) => h('path', { d, stroke, 'stroke-width': w, fill: 'none', opacity: op, ...extra })
const ink = (pts, amt) => h('path', { d: poly(pts), fill: C.ink, opacity: amt })
const lite = (pts, amt) => h('path', { d: poly(pts), fill: '#fff4dc', opacity: amt })
export const text = (x, y, str, { size = 14, fill = PAPER, weight = 400, italic = false, anchor = 'middle', family = SERIF, spacing = 0, op = 1, len } = {}) =>
  h('text', { x: n1(x), y: n1(y), 'text-anchor': anchor, 'font-family': family, 'font-size': size, 'font-weight': weight, 'font-style': italic ? 'italic' : null,
    'letter-spacing': spacing || null, fill, opacity: op === 1 ? null : op, textLength: len, lengthAdjust: len ? 'spacingAndGlyphs' : null }, str)

// a warm pool of light (gradient ids from paper.js defs)
export const glow = (cx, cy, r, op = 0.5, fill = 'glow-warm', ry) =>
  h(ry ? 'ellipse' : 'circle', ry ? { cx: n1(cx), cy: n1(cy), rx: n1(r), ry: n1(ry), fill: `url(#${fill})`, opacity: op } : { cx: n1(cx), cy: n1(cy), r: n1(r), fill: `url(#${fill})`, opacity: op })

// wood grain: a few long wavering streaks down (dir 'v') or across (dir 'h') a board
function streaks(x0, y0, x1, y1, dir, rnd, color, n = 2, op = 0.28) {
  let d = ''
  for (let i = 0; i < n; i++) {
    const t = (i + 0.3 + rnd() * 0.4) / n
    if (dir === 'v') {
      const x = lerp(x0, x1, t), len = y1 - y0, k = 3 + Math.floor(len / 60)
      d += `M${n1(x)} ${n1(y0 + 2)}`
      for (let j = 1; j <= k; j++) d += `L${n1(x + (rnd() - 0.5) * 2.2)} ${n1(y0 + (len * j) / k)}`
    } else {
      const y = lerp(y0, y1, t), len = x1 - x0, k = 3 + Math.floor(len / 60)
      d += `M${n1(x0 + 2)} ${n1(y)}`
      for (let j = 1; j <= k; j++) d += `L${n1(x0 + (len * j) / k)} ${n1(y + (rnd() - 0.5) * 2.2)}`
    }
  }
  return line(d, color, 0.9, op)
}

// a run of boards filling a rect, each its own strip of card with a seam either side
export function boards(x0, y0, x1, y1, { dir = 'v', size = 36, color = WOOD.honey, rnd, amt = 0.045, grain = 0.85, knots = 0.15 } = {}) {
  const out = g({}), len = dir === 'v' ? x1 - x0 : y1 - y0, n = Math.max(1, Math.round(len / size)), step = len / n
  let seams = '', lights = ''
  for (let i = 0; i < n; i++) {
    const a = (dir === 'v' ? x0 : y0) + i * step, b = a + step
    const col = vary(color, rnd, amt)
    const [bx0, by0, bx1, by1] = dir === 'v' ? [a, y0, b, y1] : [x0, a, x1, b]
    out.append(piece(rect(bx0, by0, bx1 - bx0, by1 - by0), col, { grain }))
    out.append(streaks(bx0 + 3, by0, bx1 - 3, by1, dir, rnd, shade(col, -0.12), 2 + Math.floor(rnd() * 2)))
    if (rnd() < knots) {
      const kx = dir === 'v' ? lerp(bx0, bx1, 0.3 + rnd() * 0.4) : lerp(bx0, bx1, rnd()), ky = dir === 'v' ? lerp(by0, by1, rnd()) : lerp(by0, by1, 0.3 + rnd() * 0.4)
      out.append(h('ellipse', { cx: n1(kx), cy: n1(ky), rx: dir === 'v' ? 2.6 : 5, ry: dir === 'v' ? 5 : 2.6, fill: shade(col, -0.16), opacity: 0.6 }))
    }
    if (i) seams += dir === 'v' ? `M${n1(a)} ${n1(y0)}L${n1(a)} ${n1(y1)}` : `M${n1(x0)} ${n1(a)}L${n1(x1)} ${n1(a)}`
    if (i) lights += dir === 'v' ? `M${n1(a + 1.4)} ${n1(y0)}L${n1(a + 1.4)} ${n1(y1)}` : `M${n1(x0)} ${n1(a + 1.4)}L${n1(x1)} ${n1(a + 1.4)}`
  }
  out.append(line(seams, WOOD.deep, 1.6, 0.6), line(lights, '#ffe9c8', 0.8, 0.14))
  return out
}

// a raised panel: a flat field inside a bevelled frame, lit from the upper left
export function panel(x, y, w, hh, color, { inset = 7, grain = 0.8, rnd = Math.random } = {}) {
  const i = inset
  return g({},
    piece(rect(x, y, w, hh), shade(color, -0.04), { grain }),
    ink([[x + w, y], [x + w, y + hh], [x, y + hh], [x + i, y + hh - i], [x + w - i, y + hh - i], [x + w - i, y + i]], 0.22),
    lite([[x, y], [x + w, y], [x + w - i, y + i], [x + i, y + i], [x + i, y + hh - i], [x, y + hh]], 0.12),
    piece(rect(x + i + 2, y + i + 2, w - 2 * i - 4, hh - 2 * i - 4), vary(color, rnd, 0.02), { grain }))
}

// brass knob / pull
const knob = (x, y, r = 3.2) => g({ filter: cut(T.thin) }, h('circle', { cx: n1(x), cy: n1(y), r, fill: BRASS }),
  h('circle', { cx: n1(x - r * 0.3), cy: n1(y - r * 0.3), r: n1(r * 0.4), fill: '#f6dc9c', opacity: 0.8 }))
const pull = (x, y, w = 18) => g({ filter: cut(T.thin) },
  line(`M${n1(x - w / 2)} ${n1(y)}Q${n1(x)} ${n1(y + w * 0.35)} ${n1(x + w / 2)} ${n1(y)}`, BRASS, 2.6),
  h('circle', { cx: n1(x - w / 2), cy: n1(y), r: 2.4, fill: shade(BRASS, -0.1) }), h('circle', { cx: n1(x + w / 2), cy: n1(y), r: 2.4, fill: shade(BRASS, -0.1) }))

// a red bow with tails
export function bow(x, y, size = 16, color = BERRY) {
  const s = size
  return g({ filter: cut(T.thin), transform: `translate(${n1(x)} ${n1(y)})` },
    piece(poly([[-1, 0], [-s * 0.4, s * 1.25], [-s * 0.12, s * 1.1], [1, 2]]), shade(color, -0.06), { grain: 0.5 }),
    piece(poly([[1, 0], [s * 0.45, s * 1.2], [s * 0.16, s * 1.08], [-1, 2]]), shade(color, -0.06), { grain: 0.5 }),
    piece(blob([[0, 0], [-s * 0.85, -s * 0.55], [-s, s * 0.1], [-s * 0.6, s * 0.35]]), color, { grain: 0.5 }),
    piece(blob([[0, 0], [s * 0.85, -s * 0.55], [s, s * 0.1], [s * 0.6, s * 0.35]]), color, { grain: 0.5 }),
    ink([[0, 0], [-s * 0.85, -s * 0.5], [-s * 0.5, -s * 0.15]], 0.18),
    h('circle', { r: n1(s * 0.24), fill: shade(color, -0.1) }))
}

// a rope of fir along a path, with bulbs; pts sampled densely along a polyline
export function garland(pts, rnd, { width = 18, bulbs = 0.5, berries = 0.3, color = C.pine } = {}) {
  const out = g({ filter: cut(T.small) }), lights = []
  const tufts = []
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i], r = width * (0.45 + rnd() * 0.22)
    const k = 11, P = []
    for (let q = 0; q < k; q++) {
      const a = (q / k) * Math.PI * 2 + rnd() * 0.3, rr = r * (q % 2 ? 0.62 : 1) * (0.9 + rnd() * 0.2)
      P.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8])
    }
    tufts.push(piece(poly(P), vary(i % 3 ? color : C.forest, rnd, 0.04), { grain: 0.7 }))
    if (rnd() < 0.5) tufts.push(ink([[x, y - r * 0.2], [x + r, y], [x, y + r * 0.7]], 0.16))
  }
  out.append(...tufts)
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]
    if (rnd() < berries) for (let k = 0; k < 3; k++) out.append(h('circle', { cx: n1(x + (k - 1) * 3.2 + (rnd() - 0.5) * 4), cy: n1(y + (k === 1 ? -3 : 1) + (rnd() - 0.5) * 3), r: 2.4, fill: BERRY }))
    else if (rnd() < bulbs) {
      const bx = x + (rnd() - 0.5) * width * 0.6, by = y + width * 0.3
      out.append(h('circle', { cx: n1(bx), cy: n1(by), r: 2.6, fill: '#ffe1a0' }))
      lights.push([bx, by])
    }
  }
  return { g: out, lights }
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
// a postcard: art panel (fill or image), white border, leaning by rotation
export function postcard({ w = 46, hh = 66, art = null, tone = '#2b3f63', motif = null, back = PAPER, label, rnd = Math.random }) {
  const out = g({})
  out.append(piece(poly(jitter([[-w / 2, -hh], [w / 2, -hh], [w / 2, 0], [-w / 2, 0]], rnd, 0.6)), back, { grain: 0.6 }))
  const ix = -w / 2 + 3.2, iy = -hh + 3.2, iw = w - 6.4, ih = hh - 6.4
  if (art) {
    out.append(h('image', { href: art, x: n1(ix), y: n1(iy), width: n1(iw), height: n1(ih), preserveAspectRatio: 'xMidYMid slice' }))
  } else {
    out.append(h('rect', { x: n1(ix), y: n1(iy), width: n1(iw), height: n1(ih), fill: tone }))
    out.append(glow(0, iy + ih * 0.42, ih * 0.6, 0.28, 'glow-window'))
    if (motif) out.append(h('g', { transform: `translate(0 ${n1(iy + ih * 0.42)}) scale(${n1(iw / 64)})` }, motif))
    if (label) out.append(text(0, iy + ih - 6, label, { size: Math.max(5, iw * 0.16), italic: true, fill: '#fbf3e4', op: 0.9 }))
  }
  out.append(lite([[-w / 2, -hh], [w / 2, -hh], [w / 2 - 2, -hh + 2], [-w / 2 + 2, -hh + 2]], 0.3))
  return out
}

// an envelope seen from the front (flap side): back color, flap lines, optional wax seal
export function envelope({ w = 54, hh = 36, color = '#f3e7cf', seal = BERRY, flap = true, rnd = Math.random, lines = false }) {
  const out = g({})
  out.append(piece(poly(jitter([[-w / 2, -hh / 2], [w / 2, -hh / 2], [w / 2, hh / 2], [-w / 2, hh / 2]], rnd, 0.5)), vary(color, rnd, 0.02), { grain: 0.5 }))
  if (flap) {
    out.append(ink([[-w / 2, -hh / 2], [0, hh * 0.12], [w / 2, -hh / 2], [w / 2, -hh / 2 + 2], [0, hh * 0.12 + 2], [-w / 2, -hh / 2 + 2]], 0.12))
    out.append(line(`M${n1(-w / 2)} ${n1(hh / 2)}L${n1(-w * 0.12)} ${n1(-hh * 0.02)}M${n1(w / 2)} ${n1(hh / 2)}L${n1(w * 0.12)} ${n1(-hh * 0.02)}`, C.ink, 0.8, 0.12))
  }
  if (lines) out.append(line(`M${n1(-w * 0.3)} ${n1(hh * 0.12)}l${n1(w * 0.4)} 0M${n1(-w * 0.3)} ${n1(hh * 0.25)}l${n1(w * 0.3)} 0`, '#4a3a2a', 0.9, 0.5))
  if (seal) {
    const r = Math.min(w, hh) * 0.16, P = []
    for (let q = 0; q < 12; q++) { const a = (q / 12) * Math.PI * 2, rr = r * (q % 2 ? 0.86 : 1) * (0.92 + rnd() * 0.16); P.push([Math.cos(a) * rr, hh * 0.1 + Math.sin(a) * rr]) }
    out.append(g({ filter: cut(T.thin) }, piece(blob(P), seal, { grain: 0.4 }),
      h('circle', { cx: 0, cy: n1(hh * 0.1), r: n1(r * 0.55), fill: 'none', stroke: shade(seal, -0.15), 'stroke-width': 0.8 }),
      lite([[-r * 0.6, hh * 0.1 - r * 0.5], [0, hh * 0.1 - r * 0.8], [-r * 0.2, hh * 0.1 - r * 0.3]], 0.25)))
  }
  return out
}

// the face of an envelope: address scribble and a stamp
export function letterFace({ w = 54, hh = 36, color = '#f3e7cf', stampInk = POSTRED, rnd = Math.random }) {
  const out = g({})
  out.append(piece(poly(jitter([[-w / 2, -hh / 2], [w / 2, -hh / 2], [w / 2, hh / 2], [-w / 2, hh / 2]], rnd, 0.5)), vary(color, rnd, 0.02), { grain: 0.5 }))
  const sw = Math.max(6, w * 0.16), sh = sw * 1.2
  out.append(h('rect', { x: n1(w / 2 - sw - 3), y: n1(-hh / 2 + 3), width: n1(sw), height: n1(sh), fill: stampInk }))
  out.append(h('rect', { x: n1(w / 2 - sw - 3), y: n1(-hh / 2 + 3), width: n1(sw), height: n1(sh), fill: 'none', stroke: '#fbf3e4', 'stroke-width': 1, 'stroke-dasharray': '1 1' }))
  let d = ''
  for (let i = 0; i < 3; i++) {
    const y = -hh * 0.02 + i * hh * 0.15, x0 = -w * 0.22, len = w * (0.42 - i * 0.06)
    d += `M${n1(x0)} ${n1(y)}`
    for (let k = 1; k <= 6; k++) d += `Q${n1(x0 + (len * (k - 0.5)) / 6)} ${n1(y - 1.6 + rnd() * 1.2)} ${n1(x0 + (len * k) / 6)} ${n1(y + (rnd() - 0.5))}`
  }
  out.append(line(d, '#3b3a4a', 0.9, 0.6))
  return out
}

// a parcel in brown paper with a twine cross, optional label, seen front-on with its top
export function parcel({ w = 40, hh = 28, top = 8, color = '#b98a5a', twine = '#e9dcc0', label = true, ribbon = null, rnd = Math.random }) {
  const out = g({})
  const col = vary(color, rnd, 0.04)
  out.append(piece(poly(jitter([[-w / 2, 0], [-w / 2, -hh], [w / 2, -hh], [w / 2, 0]], rnd, 0.8)), col, { grain: 0.8 }))
  out.append(piece(poly([[-w / 2, -hh], [-w / 2 + top * 0.6, -hh - top], [w / 2 + top * 0.6, -hh - top], [w / 2, -hh]]), shade(col, 0.07), { grain: 0.8 }))
  out.append(ink([[w / 2, 0], [w / 2, -hh], [w / 2 + top * 0.6, -hh - top], [w / 2 + top * 0.6, -top]], 0.25))
  out.append(piece(poly([[w / 2, 0], [w / 2, -hh], [w / 2 + top * 0.6, -hh - top], [w / 2 + top * 0.6, -top]]), shade(col, -0.12), { grain: 0.8 }))
  const tc = ribbon || twine, tw = ribbon ? 4 : 1.4
  out.append(line(`M${n1(-w * 0.05)} 0L${n1(-w * 0.05)} ${n1(-hh)}L${n1(-w * 0.05 + top * 0.6)} ${n1(-hh - top)}M${n1(-w / 2)} ${n1(-hh * 0.52)}L${n1(w / 2)} ${n1(-hh * 0.52)}L${n1(w / 2 + top * 0.6)} ${n1(-hh * 0.52 - top)}`, tc, tw))
  if (ribbon) out.append(bow(-w * 0.05 + top * 0.3, -hh - top * 0.5, Math.min(12, w * 0.26), ribbon))
  else out.append(line(`M${n1(-w * 0.05 + top * 0.3)} ${n1(-hh - top / 2)}c-5 -6 -9 -1 0 0c5 -6 9 -1 0 0`, twine, 1.2))
  if (label && w > 26) out.append(g({ filter: cut(T.thin) }, piece(rect(w * 0.08, -hh * 0.42, w * 0.32, hh * 0.3), PAPER, { grain: 0.4 }),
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

// ---------------- the back wall ----------------
// window: outer arch (the hole in the wall), centred on cx, from top y0 to sill y1
export const WINDOW = { cx: 800, x0: 655, x1: 945, y0: 205, y1: 545, frame: 16 }
export const archPath = (x0, x1, y0, y1) => {
  const r = (x1 - x0) / 2, sy = y0 + r
  return `M${n1(x0)} ${n1(y1)}L${n1(x0)} ${n1(sy)}A${n1(r)} ${n1(r)} 0 0 1 ${n1(x1)} ${n1(sy)}L${n1(x1)} ${n1(y1)}Z`
}

export function createBackWall({ x0 = 322, x1 = 1278, y0 = 142, y1 = 628, rail = 440, base = 606, seed = 11 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj back-wall' })
  const W = WINDOW, hole = archPath(W.x0, W.x1, W.y0, W.y1)
  const clipId = 'wall-hole'
  out.append(h('defs', {}, h('clipPath', { id: clipId }, h('path', { d: rect(x0, y0, x1 - x0, y1 - y0) + hole, 'clip-rule': 'evenodd' }))))
  const wall = g({ 'clip-path': `url(#${clipId})` })
  out.append(wall)
  wall.append(boards(x0, y0, x1, rail, { dir: 'v', size: 38, color: WOOD.honey, rnd }))
  // a soft darkening up into the ceiling and a warm wash over the middle
  wall.append(h('rect', { x: x0, y: y0, width: x1 - x0, height: 120, fill: C.ink, opacity: 0.16 }))
  // picture rail
  wall.append(piece(rect(x0, 176, x1 - x0, 8), WOOD.walnut, { grain: 0.7 }), lite([[x0, 176], [x1, 176], [x1, 178], [x0, 178]], 0.2))
  // wainscot: deep green panels under a chair rail
  wall.append(piece(rect(x0, rail, x1 - x0, base - rail), GREEN, { grain: 0.85 }))
  const pw = (x1 - x0) / 10
  for (let i = 0; i < 10; i++) wall.append(panel(x0 + i * pw + 6, rail + 18, pw - 12, base - rail - 30, GREEN, { rnd }))
  wall.append(g({ filter: cut(T.small) }, piece(rect(x0, rail - 6, x1 - x0, 14), WOOD.oak, { grain: 0.8 }), lite([[x0, rail - 6], [x1, rail - 6], [x1, rail - 3], [x0, rail - 3]], 0.25)))
  wall.append(g({ filter: cut(T.small) }, piece(rect(x0, base, x1 - x0, y1 - base), WOOD.dark, { grain: 0.8 }), lite([[x0, base], [x1, base], [x1, base + 2], [x0, base + 2]], 0.18)))
  // crown moulding along the ceiling
  wall.append(g({ filter: cut(T.mid) }, piece(rect(x0, y0, x1 - x0, 14), WOOD.dark, { grain: 0.8 }), piece(rect(x0, y0 + 14, x1 - x0, 5), WOOD.walnut, { grain: 0.6 })))
  // the window: glass first (a faint cold sheen over the view), then the frame and muntins
  const r = (W.x1 - W.x0) / 2, f = W.frame, ix0 = W.x0 + f, ix1 = W.x1 - f, sy = W.y0 + r
  const glass = archPath(ix0, ix1, W.y0 + f, W.y1)
  out.append(h('path', { d: glass, fill: '#b9cde6', opacity: 0.07 }))
  out.append(h('path', { d: `M${ix0 + 30} ${W.y1}L${ix0 + 140} ${W.y0 + 70}L${ix0 + 170} ${W.y0 + 70}L${ix0 + 60} ${W.y1}Z`, fill: '#fff', opacity: 0.035 }))
  const ring = archPath(W.x0 - 6, W.x1 + 6, W.y0 - 6, W.y1) + glass
  out.append(g({ filter: cut(T.big) }, h('path', { d: ring, fill: WOOD.walnut, 'fill-rule': 'evenodd' }),
    h('path', { d: ring, fill: 'url(#paper-grain)', 'fill-rule': 'evenodd', opacity: 0.8 })))
  out.append(line(archPath(W.x0 + 2, W.x1 - 2, W.y0 + 2, W.y1).replace(/Z$/, ''), '#e8c88f', 1.2, 0.35))
  // muntins: two posts, two rails, a fanlight in the arch
  const mc = '#eadcbe', mw = 6, third = (ix1 - ix0) / 3
  const mun = g({ filter: cut(T.small) })
  for (const x of [ix0 + third, ix0 + 2 * third]) mun.append(piece(rect(x - mw / 2, sy - Math.sqrt(Math.max(0, (r - f) ** 2 - (x - W.cx) ** 2)) + 2, mw, W.y1 - sy + Math.sqrt(Math.max(0, (r - f) ** 2 - (x - W.cx) ** 2)) - 2), mc, { grain: 0.5 }))
  for (const y of [sy, sy + (W.y1 - sy) * 0.36, sy + (W.y1 - sy) * 0.7]) mun.append(piece(rect(ix0, y - mw / 2, ix1 - ix0, mw), mc, { grain: 0.5 }))
  for (const a of [-150, -115, -65, -30]) {
    const rad = (a * Math.PI) / 180, ex = W.cx + Math.cos(rad) * (r - f), ey = sy + Math.sin(rad) * (r - f)
    const nx = -Math.sin(rad) * 2.5, ny = Math.cos(rad) * 2.5
    mun.append(piece(poly([[W.cx + nx, sy + ny], [ex + nx, ey + ny], [ex - nx, ey - ny], [W.cx - nx, sy - ny]]), mc, { grain: 0.5 }))
  }
  mun.append(piece(`M${W.cx - 28} ${sy}A28 28 0 0 1 ${W.cx + 28} ${sy}Z`, mc, { grain: 0.5 }))
  out.append(mun)
  // frost gathered in the lower corners of the panes
  const frost = g({ opacity: 0.55 })
  for (let i = 0; i < 3; i++) {
    const px0 = ix0 + i * third + mw / 2, px1 = px0 + third - mw
    frost.append(h('path', { d: blob([[px0, W.y1], [px0, W.y1 - 16 - rnd() * 8], [px0 + 10, W.y1 - 8], [px0 + 22 + rnd() * 10, W.y1 - 4], [px1 - 18, W.y1 - 3], [px1 - 6, W.y1 - 9], [px1, W.y1 - 18], [px1, W.y1]]), fill: '#eef3f8' }))
  }
  out.append(frost)
  // sill
  out.append(g({ filter: cut(T.big) }, piece(poly([[W.x0 - 22, W.y1 - 2], [W.x1 + 22, W.y1 - 2], [W.x1 + 26, W.y1 + 9], [W.x0 - 26, W.y1 + 9]]), WOOD.oak, { grain: 0.8 }),
    piece(rect(W.x0 - 26, W.y1 + 9, W.x1 - W.x0 + 52, 8), WOOD.walnut, { grain: 0.8 }), lite([[W.x0 - 22, W.y1 - 2], [W.x1 + 22, W.y1 - 2], [W.x1 + 23, W.y1 + 1], [W.x0 - 23, W.y1 + 1]], 0.3)))
  return out
}

// a garland draped over the arch with a bow at the crown
export function createWindowGarland({ seed = 14 }) {
  const rnd = seeded(seed), W = WINDOW, r = (W.x1 - W.x0) / 2 + 10, sy = W.y0 + r - 10, pts = []
  for (let a = 180; a <= 360; a += 7) pts.push([W.cx + Math.cos((a * Math.PI) / 180) * r, sy + Math.sin((a * Math.PI) / 180) * r + (rnd() - 0.5) * 2])
  // the tails hang down the sides
  const tailL = [], tailR = []
  for (let k = 1; k <= 6; k++) { tailL.push([W.x0 - 10 + Math.sin(k) * 2, sy + k * 12]); tailR.push([W.x1 + 10 - Math.sin(k) * 2, sy + k * 12]) }
  const ga = garland([...tailL.reverse(), ...pts, ...tailR], rnd, { width: 20, bulbs: 0.45, berries: 0.25 })
  const out = g({ class: 'paper-obj window-garland' }, ga.g, bow(W.cx, W.y0 - 12, 20))
  return { g: out, lights: ga.lights }
}

// on the sill: a potted poinsettia and a candle
export function createSillThings({ seed = 15 }) {
  const rnd = seeded(seed), W = WINDOW, out = g({ class: 'paper-obj sill' })
  const px = W.x0 + 30, py = W.y1 - 2
  out.append(g({ filter: cut(T.mid) }, piece(poly([[px - 13, py], [px - 16, py - 20], [px + 16, py - 20], [px + 13, py]]), '#9b4a2c', { grain: 0.7 }),
    piece(rect(px - 18, py - 24, 36, 6), '#b35a36', { grain: 0.7 })))
  const leaves = g({ filter: cut(T.small) })
  for (let i = 0; i < 9; i++) {
    const a = -170 + i * 20 + (rnd() - 0.5) * 10, len = 16 + rnd() * 8, rad = (a * Math.PI) / 180
    const cx = px, cy = py - 30, ex = cx + Math.cos(rad) * len, ey = cy + Math.sin(rad) * len * 0.8
    const nx = -Math.sin(rad) * 5, ny = Math.cos(rad) * 5
    leaves.append(piece(poly([[cx, cy], [lerp(cx, ex, 0.5) + nx, lerp(cy, ey, 0.5) + ny], [ex, ey], [lerp(cx, ex, 0.5) - nx, lerp(cy, ey, 0.5) - ny]]), i % 3 === 0 ? '#2f5a3e' : vary('#b3242f', rnd, 0.04), { grain: 0.5 }))
  }
  leaves.append(h('circle', { cx: px, cy: py - 30, r: 3, fill: '#e8c25a' }))
  out.append(leaves)
  const cx = W.x1 - 34
  out.append(g({ filter: cut(T.mid) }, piece(poly([[cx - 12, py], [cx - 8, py - 6], [cx + 8, py - 6], [cx + 12, py]]), BRASS, { grain: 0.5 }),
    piece(rect(cx - 6, py - 42, 12, 37), '#f3ead6', { grain: 0.5 }), lite([[cx - 6, py - 42], [cx - 2, py - 42], [cx - 2, py - 6], [cx - 6, py - 6]], 0.3),
    h('path', { d: `M${cx} ${py - 58}C${cx + 6} ${py - 50} ${cx + 4} ${py - 44} ${cx} ${py - 44}C${cx - 4} ${py - 44} ${cx - 6} ${py - 50} ${cx} ${py - 58}Z`, fill: '#ffd37a' }),
    h('path', { d: `M${cx} ${py - 52}C${cx + 2} ${py - 48} ${cx + 1.5} ${py - 46} ${cx} ${py - 46}C${cx - 1.5} ${py - 46} ${cx - 2} ${py - 48} ${cx} ${py - 52}Z`, fill: '#fff6d8' })))
  out.append(glow(cx, py - 50, 60, 0.45))
  return { g: out, flame: [cx, py - 50] }
}

// ---------------- side walls, ceiling, floor (drawn flat, in texture units) ----------------
// a side wall: u runs along the wall (0 .. len), v from the ceiling (0) to the floor (hh)
export function createSideWall({ len, hh = 470, rail = 290, base = 456, seed = 21, things = [] }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj side-wall' })
  out.append(boards(0, 0, len, rail, { dir: 'v', size: 38, color: shade(WOOD.honey, -0.05), rnd }))
  out.append(h('rect', { x: 0, y: 0, width: len, height: 110, fill: C.ink, opacity: 0.18 }))
  out.append(piece(rect(0, 26, len, 8), WOOD.walnut, { grain: 0.7 }))
  out.append(piece(rect(0, rail, len, base - rail), shade(GREEN, -0.03), { grain: 0.85 }))
  const pw = 112
  for (let x = 6; x + pw - 6 < len; x += pw) out.append(panel(x, rail + 18, pw - 12, base - rail - 30, shade(GREEN, -0.03), { rnd }))
  out.append(piece(rect(0, rail - 6, len, 14), WOOD.oak, { grain: 0.8 }), piece(rect(0, base, len, hh - base), WOOD.dark, { grain: 0.8 }))
  out.append(piece(rect(0, 0, len, 14), WOOD.dark, { grain: 0.8 }))
  for (const t of things) out.append(t)
  // the far end of the wall sits in shadow, the corner by the back wall is the darkest
  return out
}

// a framed picture: w x hh, art = a small group drawn inside (in a 0..1 box scaled to the opening)
export function frame(x, y, w, hh, inner, { color = WOOD.dark, mat = PAPER, gold = true } = {}) {
  const b = Math.max(5, w * 0.1)
  return g({ filter: cut(T.mid), transform: `translate(${n1(x)} ${n1(y)})` },
    piece(rect(0, 0, w, hh), color, { grain: 0.8 }),
    gold ? h('rect', { x: 2, y: 2, width: n1(w - 4), height: n1(hh - 4), fill: 'none', stroke: BRASS, 'stroke-width': 1.2, opacity: 0.8 }) : null,
    piece(rect(b, b, w - 2 * b, hh - 2 * b), mat, { grain: 0.5 }),
    h('g', { transform: `translate(${n1(b + 4)} ${n1(b + 4)}) scale(${n1(w - 2 * b - 8)} ${n1(hh - 2 * b - 8)})` }, inner),
    ink([[w, 0], [w, hh], [0, hh], [b, hh - b], [w - b, hh - b], [w - b, b]], 0.2))
}
// little framed scenes, drawn in a unit box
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

// a wall sconce: brass backplate, arm, a little glass lantern, all lit
export function sconce(x, y, s = 1) {
  return g({ filter: cut(T.small), transform: `translate(${n1(x)} ${n1(y)}) scale(${s})` },
    piece(blob([[-6, -10], [6, -10], [8, 10], [-8, 10]]), BRASS, { grain: 0.4 }),
    line('M0 2Q14 2 14 -10', BRASS, 2.5),
    piece(poly([[6, -12], [22, -12], [20, -34], [8, -34]]), '#f2b85e', { grain: 0 }),
    piece(poly([[9, -14], [19, -14], [17, -31], [11, -31]]), '#fde7ad', { grain: 0 }),
    piece(poly([[4, -34], [14, -44], [24, -34]]), WOOD.dark, { grain: 0.5 }),
    piece(rect(5, -14, 18, 3), WOOD.dark, { grain: 0.4 }))
}

export function createDoor({ x, y, w = 150, hh = 290, seed = 31 }) {
  // drawn straight on the side wall's texture; the wall's perspective foreshortens it
  const rnd = seeded(seed), out = g({ class: 'paper-obj door', transform: `translate(${n1(x)} ${n1(y)})` })
  out.append(g({ filter: cut(T.mid) }, piece(rect(-12, -12, w + 24, hh + 12), WOOD.dark, { grain: 0.8 }), lite([[-12, -12], [w + 12, -12], [w + 8, -8], [-8, -8]], 0.18)))
  out.append(piece(rect(0, 0, w, hh), '#1a1110', { grain: 0 }))
  const door = g({ filter: cut(T.small) })
  door.append(boards(0, 0, w, hh, { dir: 'v', size: w / 4, color: '#6e3c24', rnd, knots: 0 }))
  // a little window at the top showing the night
  door.append(piece(rect(w * 0.18, 18, w * 0.64, 62), WOOD.dark, { grain: 0.6 }),
    h('rect', { x: n1(w * 0.18 + 5), y: 23, width: n1(w * 0.64 - 10), height: 52, fill: '#1d3150' }),
    h('path', { d: `M${n1(w * 0.18 + 5)} 64Q${n1(w * 0.5)} 52 ${n1(w * 0.82 - 5)} 62V75H${n1(w * 0.18 + 5)}Z`, fill: '#dfe6ee' }),
    h('circle', { cx: n1(w * 0.66), cy: 36, r: 3, fill: '#f0d68e' }),
    line(`M${n1(w * 0.5)} 23V75M${n1(w * 0.18 + 5)} 49H${n1(w * 0.82 - 5)}`, '#eadcbe', 3))
  door.append(panel(w * 0.12, 100, w * 0.76, 70, '#7a4429', { rnd, inset: 6 }), panel(w * 0.12, 186, w * 0.76, 86, '#7a4429', { rnd, inset: 6 }))
  door.append(knob(w * 0.86, 176, 4.5), piece(rect(w * 0.82, 164, 10, 26), BRASS, { grain: 0.4 }))
  out.append(door)
  // a wreath on the door
  const wr = g({ filter: cut(T.small) }), cx = w * 0.5, cy = 132, R = 26
  for (let a = 0; a < 360; a += 22) {
    const rad = (a * Math.PI) / 180, P = []
    for (let q = 0; q < 9; q++) { const aa = (q / 9) * Math.PI * 2, rr = 8 * (q % 2 ? 0.6 : 1); P.push([cx + Math.cos(rad) * R + Math.cos(aa) * rr, cy + Math.sin(rad) * R + Math.sin(aa) * rr]) }
    wr.append(piece(poly(P), vary(a % 44 ? C.pine : C.forest, rnd, 0.04), { grain: 0.6 }))
  }
  for (let a = 20; a < 360; a += 60) wr.append(h('circle', { cx: n1(cx + Math.cos((a * Math.PI) / 180) * R), cy: n1(cy + Math.sin((a * Math.PI) / 180) * R), r: 3, fill: BERRY }))
  out.append(wr, bow(cx, cy + R - 2, 12))
  return out
}

export function createCeiling({ len, deep, seed = 41, beams = [] }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj ceiling' })
  out.append(boards(0, 0, len, deep, { dir: 'h', size: 30, color: '#4a2d1c', rnd, amt: 0.04, knots: 0.05 }))
  for (const u of beams) {
    out.append(g({ filter: cut(T.big) }, piece(rect(u - 22, -10, 44, deep + 20), WOOD.walnut, { grain: 0.8 }), lite([[u - 22, -10], [u - 16, -10], [u - 16, deep + 10], [u - 22, deep + 10]], 0.12),
      ink([[u + 14, -10], [u + 22, -10], [u + 22, deep + 10], [u + 14, deep + 10]], 0.25)))
    out.append(streaks(u - 14, 0, u + 12, deep, 'v', rnd, WOOD.dark, 3, 0.4))
  }
  out.append(h('rect', { x: 0, y: 0, width: len, height: deep, fill: C.ink, opacity: 0.22 }))
  return out
}

export function createFloor({ len, deep, seed = 51, rug, pools = [] }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj floor' })
  const bw = len / Math.round(len / 46)
  let joints = ''
  for (let x = 0; x < len - 1; x += bw) {
    let v = -rnd() * 300
    const col = vary(rnd() < 0.5 ? WOOD.walnut : '#6a4029', rnd, 0.04)
    while (v < deep) {
      const l = 220 + rnd() * 280, v0 = Math.max(0, v), v1 = Math.min(deep, v + l)
      out.append(piece(rect(x, v0, bw, v1 - v0), vary(col, rnd, 0.025), { grain: 0.85 }))
      out.append(streaks(x + 4, v0, x + bw - 4, v1, 'v', rnd, shade(col, -0.13), 2, 0.3))
      if (v1 < deep) joints += `M${n1(x)} ${n1(v1)}L${n1(x + bw)} ${n1(v1)}`
      v += l
    }
  }
  let seams = ''
  for (let x = bw; x < len - 1; x += bw) seams += `M${n1(x)} 0L${n1(x)} ${deep}`
  out.append(line(seams, WOOD.deep, 2, 0.7), line(joints, WOOD.deep, 1.6, 0.6))
  for (const [u, v, rx, ry, op, fill] of pools) out.append(glow(u, v, rx, op, fill || 'glow-warm', ry))
  if (rug) {
    const [u0, v0, u1, v1] = rug, R = g({ filter: cut(T.small) })
    R.append(piece(rect(u0, v0, u1 - u0, v1 - v0), '#7d2230', { grain: 0.9 }))
    R.append(h('rect', { x: u0 + 12, y: v0 + 12, width: u1 - u0 - 24, height: v1 - v0 - 24, fill: 'none', stroke: '#e2c98f', 'stroke-width': 5 }))
    R.append(h('rect', { x: u0 + 24, y: v0 + 24, width: u1 - u0 - 48, height: v1 - v0 - 48, fill: 'none', stroke: '#2f5541', 'stroke-width': 7 }))
    const cx = (u0 + u1) / 2, cy = (v0 + v1) / 2, dw = (u1 - u0) * 0.28, dh = (v1 - v0) * 0.3
    R.append(h('path', { d: poly([[cx, cy - dh], [cx + dw, cy], [cx, cy + dh], [cx - dw, cy]]), fill: '#e2c98f', opacity: 0.9 }))
    R.append(h('path', { d: poly([[cx, cy - dh * 0.6], [cx + dw * 0.6, cy], [cx, cy + dh * 0.6], [cx - dw * 0.6, cy]]), fill: '#2f5541' }))
    for (const [a, b] of [[u0 + 60, v0 + 60], [u1 - 60, v0 + 60], [u0 + 60, v1 - 60], [u1 - 60, v1 - 60]]) R.append(h('path', { d: poly([[a, b - 18], [a + 18, b], [a, b + 18], [a - 18, b]]), fill: '#e2c98f', opacity: 0.8 }))
    let fringe = ''
    for (let u = u0 + 4; u < u1; u += 7) fringe += `M${n1(u)} ${v0}l0 -10M${n1(u)} ${v1}l0 10`
    R.append(line(fringe, '#e2c98f', 2, 0.8))
    out.append(R)
  }
  return out
}

// ---------------- the registry cabinet ----------------
// returns { g, slots: [[x, y, w, h] for each of rows x cols stamp frames], drawer, sign }
export function createRegistry({ x0, x1, top, floor, caseBottom, rows = 6, cols = 6, seed = 61 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj registry' })
  const w = x1 - x0, cx = (x0 + x1) / 2
  const body = g({ filter: cut(T.big) })
  out.append(body)
  // crest: a carved pediment with a banner and a little gold crown
  const pTop = top, pBot = top + 62
  body.append(piece(`M${x0 - 4} ${pBot}L${x0 - 4} ${pTop + 34}Q${cx} ${pTop - 10} ${x1 + 4} ${pTop + 34}L${x1 + 4} ${pBot}Z`, WOOD.walnut, { grain: 0.85 }))
  body.append(line(`M${x0 + 4} ${pBot - 6}L${x0 + 4} ${pTop + 38}Q${cx} ${pTop - 1} ${x1 - 4} ${pTop + 38}L${x1 - 4} ${pBot - 6}`, BRASS, 1.6, 0.9))
  const crown = g({ filter: cut(T.small), transform: `translate(${cx} ${pTop + 6})` },
    piece(poly([[-16, 8], [-18, -6], [-9, 1], [0, -10], [9, 1], [18, -6], [16, 8]]), BRASS, { grain: 0.4 }),
    piece(rect(-17, 8, 34, 5), shade(BRASS, -0.08), { grain: 0.4 }),
    ...[-18, 0, 18].map((x) => h('circle', { cx: x, cy: x ? -7 : -11, r: 2.6, fill: '#f0d68e' })),
    h('circle', { cx: 0, cy: 3, r: 2.2, fill: BERRY }))
  // banner
  const by = pTop + 28
  const banner = g({ filter: cut(T.small) },
    piece(poly([[x0 + 2, by + 4], [x0 + 18, by - 4], [x0 + 18, by + 24], [x0 + 2, by + 30], [x0 + 10, by + 17]]), shade(POSTRED, -0.12), { grain: 0.5 }),
    piece(poly([[x1 - 2, by + 4], [x1 - 18, by - 4], [x1 - 18, by + 24], [x1 - 2, by + 30], [x1 - 10, by + 17]]), shade(POSTRED, -0.12), { grain: 0.5 }),
    piece(`M${x0 + 16} ${by - 6}Q${cx} ${by - 12} ${x1 - 16} ${by - 6}L${x1 - 16} ${by + 22}Q${cx} ${by + 16} ${x0 + 16} ${by + 22}Z`, POSTRED, { grain: 0.6 }),
    text(cx, by + 13, 'Royal Stamp Registry', { size: 15.5, italic: true, fill: PAPER, len: w - 54 }))
  // the glass-fronted case
  const cTop = pBot, cBot = caseBottom ?? floor - 128
  body.append(piece(rect(x0, cTop, w, floor - cTop), WOOD.dark, { grain: 0.85 }))
  const ix0 = x0 + 14, ix1 = x1 - 14, iy0 = cTop + 14, iy1 = cBot - 10
  body.append(piece(rect(ix0, iy0, ix1 - ix0, iy1 - iy0), VELVET, { grain: 0.9 }))
  body.append(ink([[ix0, iy0], [ix1, iy0], [ix1, iy0 + 10], [ix0 + 8, iy0 + 10], [ix0 + 8, iy1], [ix0, iy1]], 0.35))
  // gold pinstripes and corner brackets on the frame
  body.append(h('rect', { x: x0 + 5, y: cTop + 5, width: w - 10, height: cBot - cTop - 2, fill: 'none', stroke: BRASS, 'stroke-width': 1.2, opacity: 0.85 }))
  for (const [x, y, sx, sy] of [[x0 + 5, cTop + 5, 1, 1], [x1 - 5, cTop + 5, -1, 1], [x0 + 5, cBot + 3, 1, -1], [x1 - 5, cBot + 3, -1, -1]])
    body.append(h('path', { d: `M${x} ${y}l${14 * sx} 0q${-6 * sx} ${3 * sy} ${-8 * sx} ${8 * sy}q${-3 * sx} ${-2 * sy} ${-6 * sx} ${6 * sy}Z`, fill: BRASS }))
  // stamp frames (the stamps themselves are sprites, painted over these)
  const slots = [], cw = (ix1 - ix0 - 8) / cols, ch = (iy1 - iy0 - 10) / rows
  const sw = Math.min(cw - 9, (ch - 8) * 0.8), sh = sw * 1.25
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = ix0 + 4 + c * cw + (cw - sw) / 2, y = iy0 + 6 + r * ch + (ch - sh) / 2
    slots.push([x, y, sw, sh])
    body.append(h('rect', { x: n1(x - 2.5), y: n1(y - 2.5), width: n1(sw + 5), height: n1(sh + 5), fill: 'none', stroke: r < 2 ? BRASS : '#8f6a3a', 'stroke-width': r < 2 ? 1.4 : 1, opacity: 0.85 }))
    body.append(h('rect', { x: n1(x), y: n1(y), width: n1(sw), height: n1(sh), fill: '#3a0f1c', opacity: 0.5 }))
  }
  // the glass doors' frames and the centre stile
  body.append(g({ filter: cut(T.small) }, piece(rect(cx - 4, cTop + 10, 8, cBot - cTop - 14), WOOD.walnut, { grain: 0.6 }), knob(cx - 9, (cTop + cBot) / 2, 2.6), knob(cx + 9, (cTop + cBot) / 2, 2.6)))
  // drawers
  const dTop = cBot + 4, dBot = floor - 22, dh = (dBot - dTop) / 2, dw = (w - 24) / 3
  const drawers = g({ filter: cut(T.small) })
  let open = null
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const x = x0 + 12 + c * dw, y = dTop + r * dh
    if (r === 0 && c === 2) { open = [x, y, dw, dh]; drawers.append(piece(rect(x + 2, y + 2, dw - 4, dh - 4), '#140b08', { grain: 0 })); continue }
    drawers.append(panel(x + 2, y + 2, dw - 4, dh - 4, WOOD.walnut, { rnd, inset: 4 }))
    drawers.append(piece(rect(x + dw / 2 - 10, y + 9, 20, 9), BRASS, { grain: 0.4 }), piece(rect(x + dw / 2 - 8, y + 10.5, 16, 6), PAPER, { grain: 0.3 }))
    drawers.append(pull(x + dw / 2, y + dh - 14, 16))
  }
  out.append(drawers)
  // base and feet
  out.append(g({ filter: cut(T.mid) }, piece(rect(x0 - 6, floor - 22, w + 12, 12), WOOD.walnut, { grain: 0.8 }), piece(rect(x0 - 2, floor - 10, 14, 10), WOOD.deep), piece(rect(x1 - 12, floor - 10, 14, 10), WOOD.deep),
    lite([[x0 - 6, floor - 22], [x1 + 6, floor - 22], [x1 + 6, floor - 20], [x0 - 6, floor - 20]], 0.2)))
  out.append(crown, banner)
  // gold rosettes
  for (const x of [x0 + 14, x1 - 14]) out.append(g({ filter: cut(T.thin) }, h('circle', { cx: x, cy: pBot + 2, r: 5, fill: BRASS }), h('circle', { cx: x, cy: pBot + 2, r: 2, fill: shade(BRASS, -0.2) })))
  return { g: out, slots, drawer: open, case: [ix0, iy0, ix1, iy1] }
}

// the open drawer, pulled out towards you with a little heap of stamps inside
export function createOpenDrawer([x, y, w, hh], { seed = 63 } = {}) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj drawer' }), lip = 10
  const inside = g({ filter: cut(T.mid) })
  inside.append(piece(poly([[x + 2, y + 6], [x + w - 2, y + 6], [x + w + 4, y + hh - 4], [x - 4, y + hh - 4]]), '#3a2216', { grain: 0.7 }))
  const cols = ['#b3262d', '#2f5d8a', '#2f5d3c', '#a8781e', '#55407a', '#c0582a']
  for (let i = 0; i < 9; i++) inside.append(rot(x + 10 + rnd() * (w - 20), y + 14 + rnd() * (hh - 28), (rnd() - 0.5) * 50, g({ filter: cut(T.thin) }, miniStamp(11, 13, cols[i % 6], { rnd }))))
  out.append(inside)
  out.append(g({ filter: cut(T.big) }, panel(x - 6, y + hh - 4, w + 12, hh * 0.7 + lip, WOOD.walnut, { rnd, inset: 4 }),
    piece(rect(x + w / 2 - 10, y + hh + 4, 20, 9), BRASS, { grain: 0.4 }), pull(x + w / 2, y + hh + hh * 0.5, 16)))
  return out
}

// ---------------- the pigeonholes ----------------
export function createPigeonholes({ x0, x1, top, floor, rows = 3, cols = 4, seed = 71 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj pigeonholes' }), w = x1 - x0, cx = (x0 + x1) / 2
  const body = g({ filter: cut(T.big) })
  out.append(body)
  // sign board on the crown
  const sTop = top, sBot = top + 46
  body.append(piece(poly([[x0 - 6, sBot], [x0 - 6, sTop + 10], [x0 + 8, sTop], [x1 - 8, sTop], [x1 + 6, sTop + 10], [x1 + 6, sBot]]), WOOD.walnut, { grain: 0.85 }))
  const sign = g({ filter: cut(T.small) }, piece(rect(x0 + 14, sTop + 9, w - 28, 30), GREEN, { grain: 0.6 }),
    h('rect', { x: x0 + 17, y: sTop + 12, width: w - 34, height: 24, fill: 'none', stroke: BRASS, 'stroke-width': 1.2 }),
    text(cx, sTop + 30, 'Incoming Mail', { size: 17, italic: true, fill: PAPER }))
  const gTop = sBot, gBot = floor - 160
  body.append(piece(rect(x0, gTop, w, floor - gTop), WOOD.dark, { grain: 0.85 }))
  const cells = [], cw = (w - 16) / cols, chh = (gBot - gTop - 8) / rows
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = x0 + 8 + c * cw, y = gTop + 6 + r * chh
    body.append(piece(rect(x + 3, y + 3, cw - 6, chh - 6), '#1d110b', { grain: 0.4 }))
    body.append(ink([[x + 3, y + 3], [x + cw - 3, y + 3], [x + cw - 3, y + 14], [x + 12, y + 14], [x + 12, y + chh - 3], [x + 3, y + chh - 3]], 0.35))
    body.append(lite([[x + cw - 3, y + 3], [x + cw - 3, y + chh - 3], [x + 3, y + chh - 3], [x + 6, y + chh - 6], [x + cw - 6, y + chh - 6], [x + cw - 6, y + 6]], 0.06))
    cells.push([x + 3, y + 3, cw - 6, chh - 6])
  }
  // dividers catch the light along their top edges
  let div = ''
  for (let c = 1; c < cols; c++) div += `M${n1(x0 + 8 + c * cw)} ${gTop + 6}L${n1(x0 + 8 + c * cw)} ${n1(gBot - 2)}`
  for (let r = 1; r < rows; r++) div += `M${x0 + 8} ${n1(gTop + 6 + r * chh)}L${x1 - 8} ${n1(gTop + 6 + r * chh)}`
  body.append(line(div, WOOD.walnut, 6), line(div, '#ffe9c8', 0.8, 0.15))
  // a shelf ledge, then the cupboard: a cork noticeboard on the left, a door on the right
  const ledge = gBot + 4
  body.append(g({ filter: cut(T.mid) }, piece(rect(x0 - 8, ledge, w + 16, 12), WOOD.oak, { grain: 0.8 }), lite([[x0 - 8, ledge], [x1 + 8, ledge], [x1 + 8, ledge + 3], [x0 - 8, ledge + 3]], 0.25)))
  const cTop = ledge + 16, cBot = floor - 18, nbW = w * 0.5
  const board = g({ filter: cut(T.small) }, piece(rect(x0 + 10, cTop + 4, nbW, cBot - cTop - 8), WOOD.walnut, { grain: 0.7 }),
    piece(rect(x0 + 16, cTop + 10, nbW - 12, cBot - cTop - 20), '#b98b5b', { grain: 0.9 }))
  for (let i = 0; i < 40; i++) board.append(h('circle', { cx: n1(x0 + 18 + rnd() * (nbW - 16)), cy: n1(cTop + 12 + rnd() * (cBot - cTop - 24)), r: 0.8, fill: '#7a5532', opacity: 0.6 }))
  body.append(board)
  const nb = [x0 + 16, cTop + 10, nbW - 12, cBot - cTop - 20]
  const dx = x0 + 18 + nbW, dw = x1 - 10 - dx
  body.append(panel(dx, cTop + 4, dw, cBot - cTop - 8, WOOD.walnut, { rnd, inset: 5 }), knob(dx + 12, (cTop + cBot) / 2, 3))
  body.append(g({ filter: cut(T.thin) }, piece(rect(dx + dw / 2 - 18, cTop + 16, 36, 13), BRASS, { grain: 0.4 }), text(dx + dw / 2, cTop + 26, 'Parcels', { size: 8.5, fill: WOOD.deep, italic: true })))
  body.append(g({ filter: cut(T.mid) }, piece(rect(x0 - 4, floor - 18, w + 8, 10), WOOD.walnut, { grain: 0.8 }), piece(rect(x0, floor - 8, 14, 8), WOOD.deep), piece(rect(x1 - 14, floor - 8, 14, 8), WOOD.deep)))
  out.append(sign)
  // brass number plates under each hole
  cells.forEach(([x, y, cw2, ch2], i) => out.append(g({ filter: cut(T.thin) }, piece(rect(x + cw2 / 2 - 9, y + ch2 - 2, 18, 11), BRASS, { grain: 0.4 }),
    text(x + cw2 / 2, y + ch2 + 6.6, String(i + 1), { size: 8.5, weight: 600, fill: WOOD.deep }))))
  return { g: out, cells, ledge, noticeboard: nb }
}

// what's lying in a pigeonhole: k = which kind of clutter
export function holeClutter([x, y, w, hh], k, rnd) {
  const out = g({ filter: cut(T.small) }), base = y + hh
  if (k === 0) { // a few letters standing on end, one leaning out
    for (let i = 0; i < 3; i++) {
      const lh = hh * (0.55 + i * 0.06)
      out.append(rot(x + 12 + i * 8, base - 1, -8 + i * 6, g({ transform: `translate(0 ${n1(-lh / 2)}) rotate(-90)` },
        letterFace({ w: lh, hh: 15, rnd, stampInk: ['#2f5d8a', POSTRED, '#2f5d3c'][i] }))))
    }
  } else if (k === 1) { // a small parcel
    out.append(at(x + w * 0.45, base - 1, parcel({ w: w * 0.5, hh: hh * 0.4, top: 6, rnd, label: false })))
  } else if (k === 2) { // a bundle of letters tied with string, lying flat
    for (let i = 0; i < 4; i++) out.append(at(x + w * 0.5, base - 4 - i * 4, piece(rect(-w * 0.34, -4, w * 0.68, 4), ['#f3e7cf', '#e8dcc2', '#efe0c0', '#f6eedb'][i], { grain: 0.4 })))
    out.append(line(`M${n1(x + w * 0.42)} ${n1(base - 22)}L${n1(x + w * 0.42)} ${n1(base - 1)}`, '#c9a46a', 1.4))
  } else if (k === 3) { // a rolled scroll tied with ribbon
    out.append(at(x + w * 0.5, base - 7, piece(rect(-w * 0.32, -6, w * 0.64, 12), '#efe2c4', { grain: 0.5 }), h('ellipse', { cx: n1(w * 0.32), cy: 0, rx: 2.5, ry: 6, fill: '#d8c8a4' }), h('rect', { x: -2, y: -6, width: 4, height: 12, fill: BERRY })))
  }
  return out
}

// the hanging bell: brass, a red bow, on a curly bracket
export function bell(s = 1) {
  return g({ transform: `scale(${s})` },
    line('M0 -34Q0 -26 0 -20', '#3a2a1a', 1.4),
    piece('M-14 6Q-14 -20 0 -20Q14 -20 14 6L18 10L-18 10Z', BRASS, { grain: 0.5 }),
    lite([[-10, 4], [-9, -12], [-4, -17], [-6, 2]], 0.35),
    ink([[6, -16], [12, -8], [14, 6], [18, 10], [8, 10]], 0.2),
    h('circle', { cx: 0, cy: 12, r: 3.6, fill: shade(BRASS, -0.2) }),
    h('circle', { cx: 0, cy: -21, r: 3, fill: shade(BRASS, -0.15) }),
    bow(0, -24, 10))
}

// noticeboard contents
export function notes([x, y, w, hh], rnd) {
  const out = g({})
  const pin = (px, py, c = BERRY) => h('circle', { cx: n1(px), cy: n1(py), r: 2, fill: c })
  out.append(rot(x + w * 0.3, y + hh * 0.36, -4, g({ filter: cut(T.thin) }, piece(rect(-w * 0.25, -hh * 0.3, w * 0.5, hh * 0.56), '#f6efdc', { grain: 0.4 }),
    text(0, -hh * 0.12, 'Last post', { size: 9.5, family: HAND, fill: '#2e2a3a', weight: 700 }), text(0, hh * 0.02, 'Christmas', { size: 9, family: HAND, fill: '#2e2a3a', weight: 700 }),
    text(0, hh * 0.15, 'Eve!', { size: 9, family: HAND, fill: BERRY, weight: 700 }), pin(0, -hh * 0.26))))
  out.append(rot(x + w * 0.76, y + hh * 0.32, 5, g({ filter: cut(T.thin) }, postcard({ w: w * 0.36, hh: hh * 0.5, tone: '#2b3f63', rnd }), pin(0, -hh * 0.46, BRASS))))
  out.append(rot(x + w * 0.7, y + hh * 0.8, -3, g({ filter: cut(T.thin) }, piece(rect(-w * 0.2, -hh * 0.12, w * 0.4, hh * 0.22), '#fbe7a6', { grain: 0.3 }),
    line(`M${n1(-w * 0.15)} ${n1(-hh * 0.03)}l${n1(w * 0.3)} 0M${n1(-w * 0.15)} ${n1(hh * 0.04)}l${n1(w * 0.22)} 0`, '#6a5a3a', 0.8, 0.6), pin(0, -hh * 0.1, '#2f5d8a'))))
  out.append(rot(x + w * 0.24, y + hh * 0.8, 8, g({ filter: cut(T.thin) }, miniStamp(14, 17, '#2f5d3c', { rnd }), pin(0, -7, BRASS))))
  return out
}

// ---------------- the postcard stand ----------------
export function createPostcardStand({ x0, x1, top, floor, rows = 4, cols = 3, seed = 81 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj postcard-stand' }), w = x1 - x0, cx = (x0 + x1) / 2
  const body = g({ filter: cut(T.huge) })
  out.append(body)
  const pTop = top, pBot = top + 54
  // crown: an arched board with a scalloped edge
  body.append(piece(`M${x0 + 4} ${pBot}L${x0 + 4} ${pTop + 24}Q${cx} ${pTop - 14} ${x1 - 4} ${pTop + 24}L${x1 - 4} ${pBot}Z`, GREEN, { grain: 0.85 }))
  body.append(line(`M${x0 + 11} ${pBot - 5}L${x0 + 11} ${pTop + 27}Q${cx} ${pTop - 4} ${x1 - 11} ${pTop + 27}L${x1 - 11} ${pBot - 5}`, BRASS, 1.4))
  const sign = g({ filter: cut(T.small) }, text(cx, pTop + 30, 'Postcard', { size: 16, italic: true, fill: PAPER }), text(cx, pTop + 46, 'Gallery', { size: 13, italic: true, fill: '#e9cf8f', spacing: 1.5 }))
  // uprights and the back board
  const uw = 13, bTop = pBot, bBot = floor - 30
  body.append(piece(rect(x0 + uw, bTop, w - 2 * uw, bBot - bTop), '#5b2530', { grain: 0.9 }))
  body.append(piece(rect(x0, bTop - 4, uw, floor - bTop + 4), WOOD.walnut, { grain: 0.8 }), piece(rect(x1 - uw, bTop - 4, uw, floor - bTop + 4), WOOD.walnut, { grain: 0.8 }))
  body.append(lite([[x0, bTop - 4], [x0 + 3, bTop - 4], [x0 + 3, floor], [x0, floor]], 0.2), ink([[x1 - 4, bTop - 4], [x1, bTop - 4], [x1, floor], [x1 - 4, floor]], 0.3))
  for (const x of [x0 + uw / 2, x1 - uw / 2]) body.append(h('circle', { cx: x, cy: bTop - 8, r: 7, fill: BRASS }), h('circle', { cx: x - 2, cy: bTop - 10, r: 2.5, fill: '#f6dc9c', opacity: 0.8 }))
  // ledges: each a little rail the cards lean on
  const ledges = [], rh = (bBot - bTop - 12) / rows
  const ledgeG = g({ filter: cut(T.mid) })
  for (let r = 0; r < rows; r++) {
    const y = bTop + 12 + (r + 1) * rh
    ledges.push(y)
    ledgeG.append(piece(poly([[x0 + uw - 2, y - 4], [x1 - uw + 2, y - 4], [x1 - uw + 4, y + 6], [x0 + uw - 4, y + 6]]), WOOD.oak, { grain: 0.8 }),
      lite([[x0 + uw - 2, y - 4], [x1 - uw + 2, y - 4], [x1 - uw + 2, y - 2], [x0 + uw - 2, y - 2]], 0.3))
  }
  out.append(sign)
  // feet
  out.append(g({ filter: cut(T.mid) }, piece(rect(x0 - 10, floor - 8, 28, 8), WOOD.deep), piece(rect(x1 - 18, floor - 8, 28, 8), WOOD.deep)))
  // a sprig of holly on the crown
  out.append(createHolly({ x: x0 + 22, y: pTop + 22, size: 16, rotation: -20, depth: T.small, seed: seed + 1 }))
  const slots = []
  const sw = (w - 2 * uw - 16) / cols
  ledges.forEach((y, r) => {
    for (let c = 0; c < cols; c++) slots.push({ x: x0 + uw + 8 + sw * (c + 0.5), y: y - 3, row: r, col: c })
  })
  return { g: out, ledgeG, slots, ledges, sw, rh }
}

// ---------------- counters, the desk, the post box ----------------
export function createBrowsingCounter({ x0, x1, topY, floor, seed = 91 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj counter' })
  const body = g({ filter: cut(T.huge) })
  out.append(body)
  body.append(piece(rect(x0 + 10, topY + 14, x1 - x0 - 20, floor - topY - 26), WOOD.walnut, { grain: 0.85 }))
  const n = 2, pw = (x1 - x0 - 40) / n
  for (let i = 0; i < n; i++) body.append(panel(x0 + 20 + i * pw + 4, topY + 26, pw - 8, floor - topY - 56, WOOD.walnut, { rnd }))
  body.append(piece(rect(x0 + 4, floor - 14, x1 - x0 - 8, 14), WOOD.deep, { grain: 0.7 }))
  body.append(g({ filter: cut(T.mid) }, piece(poly([[x0, topY], [x1, topY], [x1 + 3, topY + 14], [x0 - 3, topY + 14]]), WOOD.oak, { grain: 0.85 }),
    lite([[x0, topY], [x1, topY], [x1, topY + 3], [x0, topY + 3]], 0.3), ink([[x0 - 3, topY + 10], [x1 + 3, topY + 10], [x1 + 3, topY + 14], [x0 - 3, topY + 14]], 0.3)))
  // a brass price plate on the front
  out.append(g({ filter: cut(T.thin) }, piece(rect((x0 + x1) / 2 - 34, topY + 30, 68, 18), BRASS, { grain: 0.4 }), text((x0 + x1) / 2, topY + 43, 'Postcards · 1d', { size: 9.5, fill: WOOD.deep, italic: true })))
  return out
}

// things on the browsing counter: stacks of postcards and fanned envelopes
export function counterThings({ x0, x1, topY, seed = 92, tones }) {
  const rnd = seeded(seed), out = g({})
  const stack = (x, n, tone) => {
    const s = g({ filter: cut(T.mid) })
    for (let i = 0; i < n; i++) s.append(rot(x + (rnd() - 0.5) * 3, topY + 1 - i * 2.4, (rnd() - 0.5) * 4, piece(rect(-24, -2.6, 48, 2.6), i === n - 1 ? tone : vary(PAPER, rnd, 0.03), { grain: 0.3 })))
    s.append(rot(x, topY - n * 2.4 - 1, (rnd() - 0.5) * 6, g({ transform: 'scale(1 0.32)' }, postcard({ w: 50, hh: 34, tone, rnd }))))
    s.append(line(`M${n1(x - 4)} ${n1(topY + 1)}L${n1(x - 4)} ${n1(topY - n * 2.4 - 4)}`, '#c9a46a', 1.2))
    return s
  }
  out.append(stack(x0 + 52, 7, tones[0]), stack(x0 + 128, 5, tones[1]))
  const fan = g({ filter: cut(T.mid) })
  for (let i = 0; i < 4; i++) fan.append(rot(x1 - 70 + i * 9, topY - 10 - i, -18 + i * 10, envelope({ w: 46, hh: 30, rnd, seal: i === 3 ? BERRY : null, color: ['#f3e7cf', '#e5d3ad', '#f6eedb', '#efdcb8'][i] })))
  out.append(fan)
  return out
}

export function createDesk({ x0, x1, topY, floor, seed = 101 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj desk' }), w = x1 - x0, cx = (x0 + x1) / 2
  const body = g({ filter: cut(T.huge) })
  out.append(body)
  const top0 = topY - 22, lipB = topY + 16
  // the top, seen from just above; the lip; the body
  body.append(piece(poly([[x0 + 14, top0], [x1 - 14, top0], [x1, topY], [x0, topY]]), '#8a5434', { grain: 0.85 }))
  body.append(streaks(x0 + 20, top0 + 2, x1 - 20, topY - 2, 'h', rnd, '#6a3d24', 4, 0.35))
  body.append(lite([[x0 + 14, top0], [x1 - 14, top0], [x1 - 13, top0 + 2], [x0 + 13, top0 + 2]], 0.25))
  body.append(piece(rect(x0, topY, w, lipB - topY), '#6e3f26', { grain: 0.85 }), lite([[x0, topY], [x1, topY], [x1, topY + 2], [x0, topY + 2]], 0.3))
  const ped = 188, kTop = lipB, kBot = floor - 14
  body.append(piece(rect(x0 + 12, kTop, w - 24, kBot - kTop), WOOD.walnut, { grain: 0.85 }))
  // pedestals with three drawers each
  for (const px of [x0 + 12, x1 - 12 - ped]) {
    const dh = (kBot - kTop - 12) / 3
    for (let i = 0; i < 3; i++) {
      const y = kTop + 6 + i * dh
      body.append(panel(px + 8, y + 3, ped - 16, dh - 6, WOOD.walnut, { rnd, inset: 6 }), pull(px + ped / 2, y + dh / 2 + 2, 26))
    }
  }
  // the kneehole, deep in shadow, with a centre drawer above it
  const kx0 = x0 + 12 + ped + 10, kx1 = x1 - 12 - ped - 10, cd = 44
  body.append(piece(rect(kx0, kTop + cd + 8, kx1 - kx0, kBot - kTop - cd - 8), '#1a0f0a', { grain: 0.3 }))
  body.append(ink([[kx0, kTop + cd + 8], [kx1, kTop + cd + 8], [kx1, kTop + cd + 30], [kx0, kTop + cd + 30]], 0.4))
  body.append(panel(kx0, kTop + 6, kx1 - kx0, cd, WOOD.walnut, { rnd, inset: 6 }))
  body.append(piece(rect(x0 + 2, kBot, w - 4, floor - kBot), WOOD.deep, { grain: 0.6 }))
  // brass plaque on the centre drawer
  const plaque = g({ filter: cut(T.small) }, piece(rect(cx - 56, kTop + 14, 112, 26), BRASS, { grain: 0.4 }),
    h('rect', { x: cx - 52, y: kTop + 17, width: 104, height: 20, fill: 'none', stroke: shade(BRASS, -0.25), 'stroke-width': 1 }),
    text(cx, kTop + 32, 'Dispatch', { size: 15, italic: true, fill: WOOD.deep, weight: 600 }))
  out.append(plaque)
  // a holly sprig tucked on the corner
  out.append(createHolly({ x: x1 - 26, y: topY - 2, size: 22, rotation: 160, depth: T.small, seed: seed + 3 }))
  return { g: out, top0 }
}

// green-shaded banker's lamp: brass base, arm, glass shade. Its light is separate (lampGlow).
export function lamp(x, y) {
  return g({ filter: cut(T.big), transform: `translate(${x} ${y})` },
    piece('M-30 0Q-30 -10 -20 -12L20 -12Q30 -10 30 0Z', BRASS, { grain: 0.5 }),
    lite([[-26, -4], [-18, -11], [-6, -11], [-14, -4]], 0.35),
    piece(rect(-4, -84, 8, 74), shade(BRASS, -0.05), { grain: 0.4 }),
    lite([[-4, -84], [-1, -84], [-1, -10], [-4, -10]], 0.35),
    piece('M-6 -82L6 -82L8 -90L-8 -90Z', BRASS, { grain: 0.4 }),
    line('M0 -90Q0 -106 -6 -110', BRASS, 3),
    piece('M-52 -96Q-50 -120 -6 -124Q38 -120 40 -96Q-6 -90 -52 -96Z', '#1f6b4a', { grain: 0.5 }),
    piece('M-48 -98Q-46 -116 -6 -119Q32 -116 36 -98', '#2f8a5f', { grain: 0.4 }),
    lite([[-40, -104], [-30, -116], [-12, -120], [-28, -110]], 0.3),
    piece('M-52 -96Q-6 -90 40 -96L40 -92Q-6 -86 -52 -92Z', '#ffe3a1', { grain: 0 }),
    h('circle', { cx: 32, cy: -70, r: 2, fill: BRASS }), line('M32 -70L32 -48', '#a88445', 1), h('circle', { cx: 32, cy: -46, r: 2.4, fill: BRASS }))
}

// open stamp album lying on the desk: two pages of sleeves inside a red leather cover
export function openAlbum({ w = 116, hh = 26, rnd = Math.random }) {
  const out = g({})
  const lw = w / 2
  out.append(piece(poly([[-lw - 6, 2], [-lw + 4, -hh - 3], [lw - 4, -hh - 3], [lw + 6, 2]]), '#6f121c', { grain: 0.7 }))
  out.append(piece(poly([[-lw - 3, 0], [-lw + 6, -hh], [-2, -hh + 2], [-2, 1]]), '#f4ecd9', { grain: 0.5 }))
  out.append(piece(poly([[lw + 3, 0], [lw - 6, -hh], [2, -hh + 2], [2, 1]]), '#efe6d0', { grain: 0.5 }))
  const cols = ['#b3262d', '#2f5d8a', '#2f5d3c', '#a8781e', '#55407a', '#c0582a']
  for (let side = -1; side <= 1; side += 2) for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const u = (c + 0.5) / 3, v = (r + 0.5) / 2
    const yy = -hh + 2 + v * (hh - 2), inset = (1 - v) * 9
    const xx = side * (4 + inset * 0.3 + u * (lw - 8 - inset))
    const sw = 10 - (1 - v) * 1.5, sh = 6 + v * 3
    out.append(h('rect', { x: n1(xx - sw / 2), y: n1(yy - sh / 2), width: n1(sw), height: n1(sh), fill: (r + c + side) % 4 === 0 ? 'none' : cols[(r * 3 + c + (side > 0 ? 3 : 0)) % 6], stroke: '#c9bfa6', 'stroke-width': 0.6 }))
  }
  out.append(line(`M0 1L0 ${-hh + 2}`, '#b6aa8c', 1.2))
  out.append(ink([[2, 1], [2, -hh + 2], [8, -hh + 2], [6, 1]], 0.12))
  return out
}

export function dateStamp() {
  return g({},
    piece('M-12 0L-12 -8L12 -8L12 0Z', '#3a2418', { grain: 0.6 }), piece(rect(-14, -11, 28, 4), '#25150d', { grain: 0.5 }),
    piece('M-4 -11L-3 -26L3 -26L4 -11Z', WOOD.oak, { grain: 0.7 }),
    piece('M-8 -26Q-8 -40 0 -40Q8 -40 8 -26Z', '#8a2a2a', { grain: 0.6 }), lite([[-6, -28], [-5, -36], [-1, -38], [-3, -28]], 0.3),
    h('rect', { x: -10, y: -6, width: 20, height: 3, fill: '#c9b48a', opacity: 0.5 }))
}
export function inkPad() {
  return g({}, piece(poly([[-16, 0], [-14, -7], [14, -7], [16, 0]]), '#2a2a3a', { grain: 0.5 }), piece(poly([[-12, -6], [-10, -9], [10, -9], [12, -6]]), '#7a1f2a', { grain: 0.4 }))
}
export function letterTray({ w = 96, rnd = Math.random }) {
  const out = g({})
  for (const [y, n] of [[0, 4], [-30, 3]]) {
    const tier = g({ filter: cut(T.small) })
    for (let i = 0; i < n; i++) tier.append(rot(-w * 0.05 + i * 4, y - 12 - i * 1.2, -3 + i * 2, g({ transform: 'scale(1 0.7)' }, letterFace({ w: w * 0.8, hh: 30, rnd, stampInk: ['#2f5d8a', POSTRED, '#2f5d3c', '#a8781e'][i] }))))
    tier.append(piece(poly([[-w / 2, y], [-w / 2 + 3, y - 14], [w / 2 - 3, y - 14], [w / 2, y]]), WOOD.oak, { grain: 0.8 }),
      lite([[-w / 2 + 3, y - 14], [w / 2 - 3, y - 14], [w / 2 - 3, y - 12], [-w / 2 + 3, y - 12]], 0.3))
    out.append(tier)
  }
  out.append(piece(rect(-w / 2 + 4, -30, 5, 30), WOOD.walnut, { grain: 0.7 }), piece(rect(w / 2 - 9, -30, 5, 30), WOOD.walnut, { grain: 0.7 }))
  out.append(g({ filter: cut(T.thin) }, piece(rect(-18, -9, 36, 7), BRASS, { grain: 0.3 }), text(0, -3.6, 'OUTGOING', { size: 5, weight: 600, fill: WOOD.deep, spacing: 0.6 })))
  return out
}
export function letterStack({ rnd = Math.random }) {
  const out = g({})
  const cols = ['#f3e7cf', '#e5d3ad', '#f6eedb', '#efdcb8', '#f3e7cf', '#e9dcc2', '#f6eedb']
  cols.forEach((c, i) => out.append(rot((rnd() - 0.5) * 4, -i * 4.2, (rnd() - 0.5) * 5, piece(rect(-28, -4.2, 56, 4.2), c, { grain: 0.4 }))))
  out.append(line('M-4 0L-4 -30M-28 -14L28 -14', '#c9a46a', 1.4))
  out.append(line('M-4 -30c-6 -6 -10 -1 0 0c6 -6 10 -1 0 0', '#c9a46a', 1.3))
  return out
}
export function inkAndQuill() {
  return g({},
    piece('M-13 0Q-15 -16 -9 -20L-6 -26L6 -26L9 -20Q15 -16 13 0Z', '#18223a', { grain: 0.5 }),
    lite([[-10, -4], [-11, -15], [-7, -19], [-7, -5]], 0.25),
    piece(rect(-7, -31, 14, 6), '#3a2418', { grain: 0.5 }),
    piece('M2 -28Q10 -60 30 -86Q26 -62 6 -30Z', '#f4efe4', { grain: 0.4 }),
    piece('M2 -28Q16 -56 30 -86Q20 -56 4 -30Z', '#dcd4c2', { grain: 0.3 }),
    line('M2 -28Q16 -58 30 -86', '#b9ad94', 0.8))
}
export function mug() {
  return g({},
    piece('M-13 0L-14 -28L14 -28L13 0Z', '#a8242f', { grain: 0.6 }),
    piece('M14 -22Q24 -22 24 -14Q24 -6 13 -6L13 -10Q20 -10 20 -14Q20 -18 14 -18Z', '#8f1e28', { grain: 0.5 }),
    h('ellipse', { cx: 0, cy: -28, rx: 14, ry: 3.4, fill: '#5a2f1e' }), h('ellipse', { cx: -3, cy: -28.6, rx: 7, ry: 1.6, fill: '#f6eee0' }),
    h('path', { d: 'M-3 -18L-2 -14L-6 -16L-6 -12L-3 -13L-2 -9L-1 -13L2 -12L2 -16L-1 -14Z', fill: '#fbf3e4', opacity: 0.85 }),
    lite([[-11, -3], [-12, -25], [-8, -25], [-8, -3]], 0.18))
}
export function waxSeal() {
  return g({}, piece('M-18 -2L16 -6L17 -2L-17 2Z', BERRY, { grain: 0.5 }), piece('M16 -6L22 -7L22 -3L17 -2Z', '#5a1018', { grain: 0.4 }),
    piece(blob([[-26, 0], [-24, -8], [-16, -10], [-10, -6], [-12, 2], [-20, 4]]), '#8f1a24', { grain: 0.4 }), h('circle', { cx: -18, cy: -3, r: 3.2, fill: 'none', stroke: '#6a121a', 'stroke-width': 0.8 }))
}
export function twineSpool() {
  return g({}, piece(rect(-10, -16, 20, 16), '#d9c39a', { grain: 0.6 }), piece(rect(-12, -18, 24, 3), WOOD.oak), piece(rect(-12, -1, 24, 3), WOOD.oak),
    line('M-10 -13L10 -12M-10 -9L10 -8M-10 -5L10 -4', '#b49a6c', 0.8, 0.8), line('M10 -6Q22 -2 30 2', '#d9c39a', 1.2))
}

export function createPostBox({ x, floor, hh = 222, r = 46, seed = 111 }) {
  const rnd = seeded(seed), out = g({ class: 'paper-obj post-box' }), top = floor - hh
  const body = g({})
  out.append(body)
  body.append(piece(rect(x - r - 8, floor - 22, 2 * r + 16, 22), '#2a1a1a', { grain: 0.6 }), lite([[x - r - 8, floor - 22], [x + r + 8, floor - 22], [x + r + 8, floor - 20], [x - r - 8, floor - 20]], 0.2))
  body.append(piece(`M${x - r} ${floor - 20}L${x - r} ${top + r * 0.75}Q${x - r} ${top + 6} ${x} ${top + 4}Q${x + r} ${top + 6} ${x + r} ${top + r * 0.75}L${x + r} ${floor - 20}Z`, POSTRED, { grain: 0.85 }))
  // cylinder shading: a lit stripe left of centre, shadow down the right
  body.append(h('path', { d: `M${x - r * 0.55} ${floor - 20}L${x - r * 0.55} ${top + r * 0.7}L${x - r * 0.25} ${top + r * 0.55}L${x - r * 0.25} ${floor - 20}Z`, fill: '#fff4dc', opacity: 0.12 }))
  body.append(h('path', { d: `M${x + r * 0.45} ${floor - 20}L${x + r * 0.45} ${top + r * 0.62}Q${x + r} ${top + r * 0.6} ${x + r} ${top + r * 0.75}L${x + r} ${floor - 20}Z`, fill: C.ink, opacity: 0.22 }))
  // cap bands
  body.append(piece(rect(x - r - 4, top + r * 0.72, 2 * r + 8, 10), shade(POSTRED, -0.06), { grain: 0.6 }), ink([[x - r - 4, top + r * 0.72 + 7], [x + r + 4, top + r * 0.72 + 7], [x + r + 4, top + r * 0.72 + 10], [x - r - 4, top + r * 0.72 + 10]], 0.3))
  body.append(piece(rect(x - r - 2, top + r * 0.72 + 64, 2 * r + 4, 6), shade(POSTRED, -0.08), { grain: 0.6 }))
  // the mouth, with a little hood over it
  const sy = top + r * 0.72 + 30
  body.append(piece(rect(x - 26, sy - 5, 52, 10), '#140a0a'), piece(`M${x - 30} ${sy - 6}Q${x} ${sy - 14} ${x + 30} ${sy - 6}L${x + 30} ${sy - 3}L${x - 30} ${sy - 3}Z`, shade(POSTRED, 0.04), { grain: 0.5 }))
  // collection plate and a gold star where a royal cipher would be
  body.append(piece(rect(x - 24, top + r * 0.72 + 84, 48, 34), '#efe2c4', { grain: 0.5 }))
  body.append(text(x, top + r * 0.72 + 95, 'LETTERS', { size: 6.5, weight: 600, fill: '#2a1a1a', spacing: 1 }))
  body.append(line(`M${x - 17} ${top + r * 0.72 + 102}l34 0M${x - 17} ${top + r * 0.72 + 108}l26 0M${x - 17} ${top + r * 0.72 + 114}l30 0`, '#4a3a2a', 0.8, 0.6))
  body.append(createStar({ x, y: top + r * 0.72 + 142, size: 10, color: BRASS, faceted: true, depth: T.thin, seed: seed + 2 }))
  body.append(text(x, top + r * 0.72 + 168, 'POST', { size: 11, weight: 600, fill: '#e9cf8f', spacing: 2 }))
  // a holly sprig and bow on the cap
  out.append(createHolly({ x: x + 12, y: top + 16, size: 16, rotation: 20, depth: T.small, seed: seed + 4 }), bow(x - 10, top + 18, 11))
  return { g: out, slot: [x, sy], bounds: [x - r - 8, top, x + r + 8, floor] }
}

// a mail sack slumped against the parcels, letters spilling from its mouth
export function mailSack({ rnd = Math.random }) {
  const out = g({})
  out.append(piece(blob([[-40, 0], [-44, -30], [-34, -62], [-14, -74], [6, -70], [20, -78], [30, -64], [40, -36], [42, 0]]), '#9a8a68', { grain: 0.9 }))
  out.append(ink([[10, -66], [30, -64], [40, -36], [42, 0], [16, 0]], 0.2))
  out.append(line('M-14 -74Q0 -80 20 -78', '#6a5a3e', 2.6), line('M-8 -60Q0 -40 -6 -10M14 -62Q20 -40 18 -10', '#7f6f52', 1, 0.5))
  out.append(text(0, -26, 'MAIL', { size: 13, weight: 600, fill: '#4a3a28', spacing: 2, op: 0.7 }))
  for (let i = 0; i < 4; i++) out.append(rot(-12 + i * 9, -76 - (i % 2) * 4, -28 + i * 18, g({ filter: cut(T.thin) }, envelope({ w: 26, hh: 17, rnd, seal: i === 1 ? BERRY : null, color: ['#f3e7cf', '#e5d3ad', '#f6eedb', '#efdcb8'][i] }))))
  return out
}

// a hanging lantern on a chain (the chain runs up off the top of the stage)
export function hangingLantern(len = 140) {
  return g({},
    line(`M0 ${-len}L0 -36`, '#2a2018', 2),
    piece(poly([[-10, -36], [10, -36], [16, -26], [-16, -26]]), WOOD.dark, { grain: 0.5 }),
    piece(poly([[-14, -26], [14, -26], [12, 14], [-12, 14]]), '#f0b55c', { grain: 0 }),
    piece(poly([[-9, -22], [9, -22], [8, 10], [-8, 10]]), '#fde6a8', { grain: 0 }),
    line('M-6 -26L-5 14M6 -26L5 14M-14 -6L14 -6', WOOD.dark, 1.8),
    piece(poly([[-16, 14], [16, 14], [10, 22], [-10, 22]]), WOOD.dark, { grain: 0.5 }),
    h('circle', { cx: 0, cy: 25, r: 3, fill: WOOD.dark }),
    piece(blob([[-14, -28], [-8, -38], [0, -42], [9, -38], [15, -28], [0, -32]]), WOOD.dark, { grain: 0.4 }))
}

// a hanging sign on two chains
export function hangingSign(w, label, { color = GREEN, len = 120, size = 17 } = {}) {
  return g({},
    line(`M${-w * 0.36} ${-len}L${-w * 0.36} -2M${w * 0.36} ${-len}L${w * 0.36} -2`, '#2a2018', 1.6, 1, { 'stroke-dasharray': '3 2' }),
    piece(`M${-w / 2} 0L${w / 2} 0L${w / 2} 26Q0 40 ${-w / 2} 26Z`, color, { grain: 0.7 }),
    h('path', { d: `M${-w / 2 + 4} 4L${w / 2 - 4} 4L${w / 2 - 4} 24Q0 36 ${-w / 2 + 4} 24Z`, fill: 'none', stroke: BRASS, 'stroke-width': 1.2 }),
    text(0, 21, label, { size, italic: true, fill: PAPER }))
}
