// Paper-cut building blocks: dyed-paper colours, an SVG element helper, cut paths,
// the shared defs (grain, glows, cut-paper shadow filters) and the layer container.

import { drop } from '../lib/device'
export const NS = 'http://www.w3.org/2000/svg'
export const VIEW = { w: 1600, h: 900 } // every scene layer shares this viewBox

export const C = {
  navy: '#14243B', deep: '#243C58', mountain: '#55748B', pine: '#294B3A', forest: '#3D6547', sage: '#879875',
  burgundy: '#782B35', cream: '#F0E2C4', snow: '#F3F0E7', gold: '#D9A94F', amber: '#D88936',
  kraft: '#6f4a32', bark: '#4a3226', iron: '#1b2738', ink: '#08111f', ice: '#dfe7ee',
}
const SHADOW = '#050b16'

export const lerp = (a, b, t) => a + (b - a) * t
export const n1 = (v) => Math.round(v * 10) / 10
export const pt = ([x, y]) => `${n1(x)} ${n1(y)}`

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(NS, tag)
  for (const k in attrs) if (attrs[k] != null && attrs[k] !== false) el.setAttribute(k, attrs[k])
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c)
  return el
}

// ---- colour: each sheet of card is dyed a touch differently ----
function hsl(hex) {
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const hue = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [hue / 6, s, l]
}
function hex(hu, s, l) {
  const f = (n) => {
    const k = (n + hu * 12) % 12, a = s * Math.min(l, 1 - l)
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('')
}
const clamp01 = (v) => Math.min(1, Math.max(0, v))
export function shade(color, dl = 0, ds = 0) {
  const [hu, s, l] = hsl(color)
  return hex(hu, clamp01(s + ds), clamp01(l + dl))
}
export const vary = (color, rnd, amt = 0.03) => shade(color, (rnd() - 0.5) * 2 * amt, (rnd() - 0.5) * amt)

// ---- cut paths ----
// straight scissor cuts between points
export const poly = (pts) => 'M' + pts.map(pt).join('L') + 'Z'
// a soft hand-cut curve through the midpoints (closed)
export function blob(pts) {
  const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  let d = 'M' + pt(mid(pts[n - 1], pts[0]))
  for (let i = 0; i < n; i++) d += 'Q' + pt(pts[i]) + ' ' + pt(mid(pts[i], pts[(i + 1) % n]))
  return d + 'Z'
}
// nudge every point so no edge is ruler-straight
export const jitter = (pts, rnd, a = 1) => pts.map(([x, y]) => [x + (rnd() - 0.5) * a, y + (rnd() - 0.5) * a])
// break long edges into short wavering cuts
export function waver(pts, rnd, step = 16, amp = 1.2) {
  const out = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / step))
    const nx = -(b[1] - a[1]) / (len || 1), ny = (b[0] - a[0]) / (len || 1)
    out.push(a)
    for (let k = 1; k < n; k++) {
      const t = k / n, o = (rnd() - 0.5) * 2 * amp
      out.push([lerp(a[0], b[0], t) + nx * o, lerp(a[1], b[1], t) + ny * o])
    }
  }
  return out
}
// the polyline from its start up to fraction t of its length
export function along(pl, t) {
  const seg = []
  let total = 0
  for (let i = 1; i < pl.length; i++) {
    const l = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1])
    seg.push(l); total += l
  }
  let left = total * t
  const out = [pl[0]]
  for (let i = 1; i < pl.length; i++) {
    if (left <= seg[i - 1]) {
      const k = left / (seg[i - 1] || 1)
      out.push([lerp(pl[i - 1][0], pl[i][0], k), lerp(pl[i - 1][1], pl[i][1], k)])
      return out
    }
    left -= seg[i - 1]
    out.push(pl[i])
  }
  return out
}

// ---- shared defs ----
let defs = null
export let grainTile = null // the grain as a canvas, for pieces drawn straight onto a canvas
const made = new Set()

export function createDefs() {
  const root = h('svg', { class: 'paper-defs', width: 0, height: 0, 'aria-hidden': 'true' })
  defs = h('defs')
  made.clear()
  root.append(defs)
  defs.append(
    grain(),
    glow('glow-warm', [[0, '#ffe2a0', 0.95], [0.25, '#f3b65a', 0.5], [0.6, '#d88936', 0.14], [1, '#d88936', 0]]),
    glow('glow-window', [[0, '#ffd98c', 0.8], [0.45, '#e9a04a', 0.28], [1, '#d88936', 0]]),
    glow('glow-moon', [[0, '#f8e2a8', 0.3], [0.3, '#e7bd66', 0.1], [0.65, '#d9a94f', 0.03], [1, '#d9a94f', 0]]),
  )
  return root
}

function glow(id, stops) {
  return h('radialGradient', { id }, stops.map(([o, c, a]) => h('stop', { offset: o, 'stop-color': c, 'stop-opacity': a })))
}

// Fine paper grain: faint light and dark specks, a few fibres and dye blotches, tiled.
// Drawn once into a canvas; laid over each piece as a pattern so it costs nothing per frame.
function grain() {
  const S = 256, c = document.createElement('canvas')
  c.width = c.height = S
  const x = c.getContext('2d'), img = x.createImageData(S, S), rnd = seeded(91)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = rnd(), dark = n < 0.5, a = Math.pow(Math.abs(n - 0.5) * 2, 3)
    img.data[i] = dark ? 40 : 255; img.data[i + 1] = dark ? 34 : 250; img.data[i + 2] = dark ? 28 : 240
    img.data[i + 3] = a * (dark ? 40 : 30)
  }
  x.putImageData(img, 0, 0)
  const wrap = (fn) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) fn(ox, oy) }
  for (let i = 0; i < 9; i++) {
    const bx = rnd() * S, by = rnd() * S, r = 30 + rnd() * 60, dark = rnd() < 0.5
    wrap((ox, oy) => {
      const g = x.createRadialGradient(bx + ox, by + oy, 0, bx + ox, by + oy, r)
      g.addColorStop(0, dark ? 'rgba(30,20,10,0.05)' : 'rgba(255,250,235,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0)')
      x.fillStyle = g; x.fillRect(bx + ox - r, by + oy - r, r * 2, r * 2)
    })
  }
  x.lineCap = 'round'
  for (let i = 0; i < 150; i++) {
    const fx = rnd() * S, fy = rnd() * S, a = rnd() * Math.PI * 2, l = 5 + rnd() * 14, bend = (rnd() - 0.5) * 6
    x.strokeStyle = rnd() < 0.55 ? 'rgba(255,250,238,0.1)' : 'rgba(40,30,20,0.07)'
    x.lineWidth = 0.5 + rnd() * 0.6
    wrap((ox, oy) => {
      x.beginPath(); x.moveTo(fx + ox, fy + oy)
      x.quadraticCurveTo(fx + ox + Math.cos(a) * l / 2 + bend, fy + oy + Math.sin(a) * l / 2 - bend, fx + ox + Math.cos(a) * l, fy + oy + Math.sin(a) * l)
      x.stroke()
    })
  }
  grainTile = c
  return h('pattern', { id: 'paper-grain', patternUnits: 'userSpaceOnUse', width: S, height: S },
    h('image', { href: c.toDataURL(), width: S, height: S }))
}

// Cut-paper shadow, light from the upper left: a soft cast shadow down-right, a tight occlusion
// halo where the piece touches the card behind, a crisp sliver for the card's own thickness, and
// optionally shaded / lit rims on the face so big sheets read as card rather than flat colour.
// part: 'all', or a piece that can lift off the card is split in two: 'cast' (the shadow it throws on the
// card behind, which stays put) and 'body' (the piece itself with its own thickness), drawn separately.
// edge: how strongly the card's cut edge catches the light along its upper-left side (0 = not at all).
export function cut({ blur = 4, dist = 3, opacity = 0.4, rim = false, edge = 0, part = 'all' } = {}) {
  blur = n1(blur); dist = n1(dist); opacity = Math.round(opacity * 100) / 100; edge = part === 'cast' ? 0 : Math.round(edge * 100) / 100
  const id = `cut-${blur}-${dist}-${opacity}-${rim ? 1 : 0}${edge ? '-e' + edge : ''}${part === 'all' ? '' : '-' + part}`.replace(/\./g, '_')
  if (!made.has(id)) { made.add(id); defs.append(cutFilter(id, blur, dist, opacity, rim, part, edge)) }
  return `url(#${id})`
}

function cutFilter(id, blur, dist, opacity, rim, part = 'all', edge = 0) {
  const f = h('filter', { id, x: '-25%', y: '-25%', width: '160%', height: '170%', 'color-interpolation-filters': 'sRGB' },
    h('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: blur, result: 'b' }),
    h('feOffset', { in: 'b', dx: dist, dy: n1(dist * 1.3), result: 'bo' }),
    h('feFlood', { 'flood-color': SHADOW, 'flood-opacity': opacity }),
    h('feComposite', { in2: 'bo', operator: 'in', result: 'cast' }),
    h('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: n1(Math.max(0.8, blur * 0.25)), result: 'a' }),
    h('feFlood', { 'flood-color': SHADOW, 'flood-opacity': Math.min(0.5, opacity * 0.8) }),
    h('feComposite', { in2: 'a', operator: 'in', result: 'occl' }),
    h('feOffset', { in: 'SourceAlpha', dx: n1(Math.min(1.6, 0.4 + dist * 0.2)), dy: n1(Math.min(2, 0.5 + dist * 0.25)), result: 't' }),
    h('feFlood', { 'flood-color': SHADOW, 'flood-opacity': 0.55 }),
    h('feComposite', { in2: 't', operator: 'in', result: 'thick' }),
  )
  const merge = part === 'cast' ? ['cast', 'occl'] : part === 'body' ? ['thick', 'SourceGraphic'] : ['cast', 'occl', 'thick', 'SourceGraphic']
  if (rim && part !== 'cast') {
    f.append(
      h('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: 3, result: 'r' }),
      h('feOffset', { in: 'r', dx: -3, dy: -3, result: 'ru' }),
      h('feComposite', { in: 'SourceAlpha', in2: 'ru', operator: 'out', result: 'rd' }),
      h('feFlood', { 'flood-color': SHADOW, 'flood-opacity': 0.2 }),
      h('feComposite', { in2: 'rd', operator: 'in', result: 'rimDark' }),
      h('feOffset', { in: 'r', dx: 3, dy: 3, result: 'rl' }),
      h('feComposite', { in: 'SourceAlpha', in2: 'rl', operator: 'out', result: 'ld' }),
      h('feFlood', { 'flood-color': '#fff6e2', 'flood-opacity': 0.13 }),
      h('feComposite', { in2: 'ld', operator: 'in', result: 'rimLit' }),
    )
    merge.push('rimDark', 'rimLit')
  }
  if (edge) {
    // a hairline of the card's pale core showing along the cut, where the light comes from
    f.append(
      h('feOffset', { in: 'SourceAlpha', dx: 1.1, dy: 1.1, result: 'eo' }),
      h('feComposite', { in: 'SourceAlpha', in2: 'eo', operator: 'out', result: 'eb' }),
      h('feFlood', { 'flood-color': '#fff3da', 'flood-opacity': edge }),
      h('feComposite', { in2: 'eb', operator: 'in', result: 'edgeLit' }),
    )
    merge.push('edgeLit')
  }
  f.append(h('feMerge', {}, merge.map((m) => h('feMergeNode', { in: m }))))
  return f
}

// One cut piece of card: its colour plus the grain laid over it.
export function piece(d, fill, { grain = 0.8, filter, ...attrs } = {}) {
  return h('g', { filter, ...attrs },
    h('path', { d, fill }),
    grain ? h('path', { d, fill: 'url(#paper-grain)', opacity: grain }) : null)
}

// A layer of the diorama: its own SVG (so it can move, hide or restack on its own) in a div.
// Painted layers keep the SVG off-page and show a bitmap of it (see rasterize); live ones show the SVG.
export function createPaperLayer({ id, parallax = 0, live = false }) {
  const el = document.createElement('div')
  el.className = 'paper-layer'
  el.dataset.layer = id
  const svg = h('svg', { viewBox: `0 0 ${VIEW.w} ${VIEW.h}`, preserveAspectRatio: 'xMidYMid slice', overflow: 'visible', 'aria-hidden': 'true' })
  const canvas = live ? null : document.createElement('canvas')
  el.append(live ? svg : canvas)
  return { id, el, svg, canvas, parallax, offset: [0, 0], add(...kids) { svg.append(...kids.flat()); return this } }
}

// Fonts for lettering on painted pieces. An SVG drawn as an image can't see the page's fonts, so
// any that a layer uses are embedded in it (see setPaperFonts).
let fontCSS = '', fontsLoaded = Promise.resolve()
export function setPaperFonts(css) { fontCSS = css }
// fetch font files (urls) and embed them: [[family, weight, style, url]]
export function loadPaperFonts(list) {
  const asData = (url) => fetch(url).then((r) => r.blob()).then((b) => new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b) }))
  fontsLoaded = Promise.all(list.map(async ([family, weight, style, url]) =>
    `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};src:url(${await asData(url)}) format('woff2')}`))
    .then((faces) => { fontCSS = faces.join('') })
    .catch(() => {})
  return fontsLoaded
}

// Paint an SVG (its user-space box = [x, y, w, h]) into a new canvas of wpx x hpx css px at dpr.
// prepare(clone) may rework the copy first (e.g. swap filters); the original is never touched.
export async function paintSVG(src, box, wpx, hpx, dpr, prepare) {
  if (src.querySelector('text')) await fontsLoaded
  const svg = src.cloneNode(true)
  prepare?.(svg) // first: it may add filters to the shared defs
  svg.prepend(defs.cloneNode(true))
  if (fontCSS && svg.querySelector('text')) svg.prepend(h('style', {}, fontCSS))
  svg.setAttribute('viewBox', box.map(n1).join(' '))
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('width', Math.round(wpx * dpr))
  svg.setAttribute('height', Math.round(hpx * dpr))
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(wpx * dpr)); c.height = Math.max(1, Math.round(hpx * dpr))
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    return c
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Paint an off-page layer SVG into its canvas once: the filters and grain are costly to draw, so the
// browser should only ever move finished pixels. box = [x, y, w, h] of the SVG's user space to show.
export async function rasterize(L, box, wpx, hpx, dpr, prepare) {
  const c = await paintSVG(L.svg, box, wpx, hpx, dpr, prepare)
  // swap in one go so a resize never shows a half-drawn layer
  L.canvas.width = c.width; L.canvas.height = c.height
  L.canvas.getContext('2d').drawImage(c, 0, 0)
  drop(c)
}

// a small repeatable random source, so the same seed always cuts the same paper
export function seeded(seed = 7) {
  let s = seed
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0
    return ((s >>> 0) % 100000) / 100000
  }
}
