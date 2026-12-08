// The theatre: burgundy curtains gathered into gold tiebacks and a scalloped valance, laid out
// in real pixels (rebuilt on resize) so the drapes never stretch. The frame itself is CSS.
import { C, h, piece, poly, blob, cut, shade, vary, seeded, lerp, n1, pt, grainTile } from './paper'

const DRAPE = { blur: 14, dist: 8, opacity: 0.55 }
const FOLD = { blur: 5, dist: 2.5, opacity: 0.42 }
const TRIM = { blur: 2, dist: 1.5, opacity: 0.45 }

export function createTheatre() {
  const el = document.createElement('div')
  el.className = 'paper-layer paper-theatre'
  el.dataset.layer = 'theatre'
  // three sheets, back to front: the drapes at rest (painted once with grain and shadows), the drapes
  // while they move (drawn every frame, plain, always covering the resting ones), and the valance
  const svg = h('svg', { 'aria-hidden': 'true' }), live = document.createElement('canvas'), canvas = document.createElement('canvas')
  const drapes = { svg: h('svg', { 'aria-hidden': 'true' }), canvas: document.createElement('canvas'), full: true }
  live.className = 'live'
  el.append(drapes.canvas, live, canvas)
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  let sides = [], W = 1, H = 1, t = 0, done = false, grain
  const draw = () => {
    if (done) return
    // same resolution as the painted drapes, so the hand-over at the end is seamless
    const dpr = Math.min(devicePixelRatio || 1, 1.5)
    if (live.width !== Math.round(W * dpr) || live.height !== Math.round(H * dpr)) { live.width = Math.round(W * dpr); live.height = Math.round(H * dpr) }
    const x = live.getContext('2d'), e = t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2
    grain ??= x.createPattern(grainTile, 'repeat')
    x.setTransform(dpr, 0, 0, dpr, 0, 0)
    x.clearRect(0, 0, W, H)
    for (const s of sides) {
      const list = s.strips(e)
      if (s.side < 0) list.reverse()
      // a hard offset copy under each fold stands in for its shadow (blurred canvas shadows are too slow per
      // frame): a crease on the fold drawn before it, and a deeper one from the leading edge onto the stage
      for (const { pts, color, j } of list) {
        x.fillStyle = 'rgba(5, 11, 22, 0.38)'; trace(x, pts, j === list.length - 1 ? 7 * s.side : -3); x.fill()
        x.fillStyle = color; trace(x, pts); x.fill()
      }
      // the paper grain over the whole drape in one pass, as on the painted pieces
      x.beginPath(); for (const { pts } of list) trace(x, pts, 0, true)
      x.fillStyle = grain; x.globalAlpha = 0.9; x.fill(); x.globalAlpha = 1
      x.strokeStyle = C.gold; x.lineWidth = 3; x.globalAlpha = 0.9
      trace(x, s.braid(e)); x.stroke()
      x.globalAlpha = 1
    }
  }
  const finish = () => {
    t = 1; draw(); done = true
    el.classList.add('opened')
    setTimeout(() => { live.hidden = true }, 700)
  }
  return {
    id: 'theatre', el, svg, canvas, drapes, full: true, parallax: 0.02, offset: [0, 0],
    build(w, hgt) {
      W = w; H = hgt
      const rnd = seeded(31), vh = Math.max(54, Math.min(118, hgt * 0.12)), cw = Math.max(54, Math.min(220, w * 0.11))
      sides = [1, -1].map((side) => curtain(w, hgt, cw, vh, side, rnd))
      for (const s of [svg, drapes.svg]) s.setAttribute('viewBox', `0 0 ${w} ${hgt}`)
      drapes.svg.replaceChildren(...sides.map((s) => s.g))
      svg.replaceChildren(valance(w, vh, rnd))
      draw()
    },
    // draw the curtains back from closed to their tiebacks
    open() {
      if (done || t > 0) return
      if (calm) return finish()
      let t0
      const step = (now) => {
        t0 ??= now // timed from the first frame actually drawn, so it never starts with a jump
        t = Math.min(1, (now - t0) / 2600)
        if (t < 1) { draw(); requestAnimationFrame(step) } else finish()
      }
      requestAnimationFrame(step)
    },
  }
}

const trace = (x, pts, d = 0, more = false) => { if (!more) x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px + d, py) : x.moveTo(px + d, py))) }

// inner edge of a drape: straight under the valance, gathered into the tieback, flaring to the floor
function edge(hgt, cw, vh) {
  const ys = [0, vh, hgt * 0.32, hgt * 0.6, hgt * 0.82, hgt + 20], xs = [cw, cw, cw * 0.84, cw * 0.4, cw * 0.62, cw * 0.96]
  return (y) => {
    let i = 0
    while (i < ys.length - 2 && y > ys[i + 1]) i++
    const t = Math.min(1, Math.max(0, (y - ys[i]) / (ys[i + 1] - ys[i])))
    return lerp(xs[i], xs[i + 1], (1 - Math.cos(Math.PI * t)) / 2)
  }
}

function curtain(w, hgt, cw, vh, side, rnd) {
  const open = edge(hgt, cw, vh), X = (x) => (side > 0 ? x : w - x), tie = hgt * 0.6
  const us = [0, 0.15, 0.31, 0.47, 0.63, 0.8, 1].map((u, i) => (i && i < 6 ? u + (rnd() - 0.5) * 0.04 : u))
  const tones = [0.05, -0.05, 0.02, -0.09, 0.06, -0.03]
  const colors = tones.map((tn) => vary(shade(C.burgundy, tn), rnd, 0.015))
  // e = how far open: 0 meets its partner just past the middle, 1 is gathered into the tieback
  const inner = (e) => (e >= 1 ? open : (y) => lerp(w / 2 + 6, open(y), e))
  const strips = (e) => {
    const xi = inner(e)
    return colors.map((color, j) => {
      const a = [], b = []
      for (let k = 0; k <= 40; k++) {
        const y = -10 + (k / 40) * (hgt + 30), x = xi(y), wob = Math.sin(y * 0.02 + j) * 1.2
        a.push([X(us[j] * x - (j ? 0 : 30) + wob), y])
        b.unshift([X(us[j + 1] * x + wob + 1.5), y]) // a hair of overlap so no seam opens between folds
      }
      return { pts: [...a, ...b], color, j }
    })
  }
  // gold braid down the leading edge
  const braid = (e) => { const xi = inner(e); return Array.from({ length: 41 }, (_, k) => { const y = vh + (k / 40) * (hgt - vh + 20); return [X(xi(y) - 3), y] }) }

  const g = h('g', { class: 'paper-obj curtain', 'data-name': side > 0 ? 'curtain-left' : 'curtain-right', filter: cut(DRAPE) })
  const folds = strips(1).map(({ pts, color }) => h('g', { filter: cut(FOLD) }, piece(poly(pts), color, { grain: 0.9 })))
  // the fold on the open side sits on top, so its shadow falls across the ones behind
  g.append(...(side > 0 ? folds : folds.reverse()))
  g.append(h('path', { d: 'M' + braid(1).map(pt).join('L'), fill: 'none', stroke: C.gold, 'stroke-width': 3, opacity: 0.9 }))
  // tieback cord round the gathered drape, and its tassel
  const xi = open(tie) + 10
  const band = [[-6, tie - 9], [xi * 0.5, tie - 12], [xi, tie - 6], [xi, tie + 7], [xi * 0.5, tie + 4], [-6, tie + 9]].map(([x, y]) => [X(x), y])
  let twist = ''
  for (let x = 4; x < xi - 2; x += 7) twist += `M${n1(X(x))} ${n1(tie - 8)}L${n1(X(x + 5))} ${n1(tie + 6)}`
  const tx = X(xi - 2), cord = tie + 34
  g.append(h('g', { filter: cut(TRIM) },
    piece(blob(band), C.gold, { grain: 0.6 }),
    h('path', { d: twist, stroke: shade(C.gold, -0.18), 'stroke-width': 1.4 }),
    h('path', { d: `M${n1(tx)} ${n1(tie + 4)}Q${n1(tx + side * 8)} ${n1(tie + 18)} ${n1(tx)} ${n1(cord)}`, fill: 'none', stroke: C.gold, 'stroke-width': 2.4 }),
    h('circle', { cx: n1(tx), cy: n1(cord + 5), r: 6, fill: shade(C.gold, 0.05) }),
    piece(poly([[tx - 7, cord + 9], [tx + 7, cord + 9], [tx + 11, cord + 44], [tx - 11, cord + 44]]), C.gold, { grain: 0.6 }),
    h('path', { d: Array.from({ length: 6 }, (_, k) => `M${n1(tx - 8 + k * 3.2)} ${n1(cord + 14)}L${n1(tx - 10 + k * 4)} ${n1(cord + 43)}`).join(''), stroke: shade(C.gold, -0.2), 'stroke-width': 0.9 })))
  return { g, side, strips, braid }
}

function valance(w, vh, rnd) {
  const g = h('g', { class: 'paper-obj valance', 'data-name': 'valance', filter: cut(DRAPE) })
  const n = Math.max(5, Math.round(w / 150)), sw = w / n
  // a row of scallops whose tops sit at y0 and bottoms dip to y0 + depth
  const scallops = (y0, depth, offset) => {
    let d = `M-20 -10L${w + 20} -10L${w + 20} ${n1(y0)}`
    for (let i = n + 1; i >= 0; i--) {
      const x1 = i * sw + offset, x0 = x1 - sw
      d += `L${n1(x1)} ${n1(y0)}Q${n1((x0 + x1) / 2)} ${n1(y0 + depth * 2)} ${n1(x0)} ${n1(y0)}`
    }
    return d + `L-20 ${n1(y0)}Z`
  }
  g.append(h('g', { filter: cut(FOLD) }, piece(scallops(vh * 0.5, vh * 0.34, sw / 2), shade(C.burgundy, -0.1), { grain: 0.9 })))
  const front = h('g', { filter: cut(FOLD) }, piece(scallops(vh * 0.62, vh * 0.38, 0), shade(C.burgundy, 0.03), { grain: 0.9 }))
  // pleats gathered into each scallop
  let pleats = ''
  for (let i = 0; i <= n; i++) {
    const cx = i * sw - sw / 2
    for (const k of [-0.22, 0.2]) {
      const x = cx + k * sw
      pleats += `M${n1(x - 3)} 0L${n1(x + 3)} 0L${n1(x + k * 10 + 2)} ${n1(vh * 0.62 + vh * 0.3)}L${n1(x + k * 10 - 3)} ${n1(vh * 0.62 + vh * 0.28)}Z`
    }
  }
  front.append(h('path', { d: pleats, fill: C.ink, opacity: 0.2 }))
  // gold fringe along the hem
  let hem = ''
  for (let i = 0; i <= n; i++) {
    const x0 = (i - 1) * sw, x1 = i * sw
    hem += `M${n1(x1)} ${n1(vh * 0.62 - 2)}Q${n1((x0 + x1) / 2)} ${n1(vh * 0.62 + vh * 0.76 - 4)} ${n1(x0)} ${n1(vh * 0.62 - 2)}`
  }
  front.append(h('path', { d: hem, fill: 'none', stroke: C.gold, 'stroke-width': 2.4 }),
    h('path', { d: hem, fill: 'none', stroke: shade(C.gold, -0.08), 'stroke-width': 7, 'stroke-dasharray': '1.2 3', transform: 'translate(0 4)' }))
  g.append(front)
  // tassels where the scallops meet, and the rod across the top
  for (let i = 0; i <= n; i++) {
    const x = i * sw, y = vh * 0.62
    g.append(h('g', { filter: cut(TRIM) }, h('circle', { cx: n1(x), cy: n1(y + 3), r: 4, fill: C.gold }),
      piece(poly([[x - 4, y + 6], [x + 4, y + 6], [x + 6, y + 24], [x - 6, y + 24]]), shade(C.gold, -0.04), { grain: 0.5 })))
  }
  g.append(h('rect', { x: -20, y: -10, width: w + 40, height: 20, fill: '#2a1a12' }), h('rect', { x: -20, y: 9, width: w + 40, height: 2.5, fill: C.gold }))
  return g
}
