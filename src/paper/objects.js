// The cut-paper pieces of the diorama. Every create*() takes { x, y, rotation, scale, seed,
// depth (how far it stands off the card behind: sets its shadow), shadow (multiplier),
// texture (grain strength), name } plus its own size / colour options, and returns an SVG <g>.
import { C, h, piece, poly, blob, jitter, waver, along, lerp, shade, vary, cut, seeded, n1, pt } from './paper'

export const DEPTHS = {
  sky: { blur: 2, dist: 1.2, opacity: 0.3 },
  far: { blur: 2.5, dist: 1.6, opacity: 0.28 },
  mountain: { blur: 3.5, dist: 2.6, opacity: 0.36 },
  forestFar: { blur: 2.6, dist: 2, opacity: 0.4 },
  forestMid: { blur: 5, dist: 4, opacity: 0.46 },
  structure: { blur: 6, dist: 5, opacity: 0.48 },
  deco: { blur: 5, dist: 4, opacity: 0.48 },
  ground: { blur: 6, dist: 4, opacity: 0.42 },
  fore: { blur: 10, dist: 8, opacity: 0.55 },
}
const TIER = { blur: 2.2, dist: 1.8, opacity: 0.42 } // a tier of boughs lying on the one below
const THIN = { blur: 1.4, dist: 1, opacity: 0.4 } // snow, trims, small pieces

export function shadowFor(depth = 'ground', shadow = 1, rim = false) {
  const p = typeof depth === 'string' ? DEPTHS[depth] : depth
  return cut({ blur: p.blur, dist: p.dist * shadow, opacity: Math.min(0.85, p.opacity * shadow), rim })
}

function root(kind, { x = 0, y = 0, rotation = 0, scale = 1, name } = {}) {
  let t = `translate(${n1(x)} ${n1(y)})`
  if (rotation) t += ` rotate(${rotation})`
  if (scale !== 1) t += ` scale(${scale})`
  return h('g', { class: `paper-obj ${kind}`, 'data-name': name, transform: t })
}
const facet = (pts, amt) => h('path', { d: poly(pts), fill: C.ink, opacity: amt })

// ---------------- sky ----------------
// A sheet of sky card hanging from the top (edge below) or rising from the bottom (edge above).
export function createSkySheet(o) {
  const { edge = 300, from = 'top', color = C.navy, amp = 14, seed = 1, depth = 'sky', shadow = 1, texture = 0.7 } = o
  const rnd = seeded(seed), pts = [], ph = rnd() * 6, ph2 = rnd() * 6
  for (let i = 0; i <= 40; i++) {
    const x = -300 + i * 55
    pts.push([x, edge + Math.sin(x * 0.004 + ph) * amp + Math.sin(x * 0.011 + ph2) * amp * 0.35 + (rnd() - 0.5) * 2])
  }
  const far = from === 'top' ? -400 : 1400
  const g = root('sky-sheet', o)
  g.append(piece(blob([...pts, [1900, far], [-300, far]]), vary(color, rnd, 0.01), { grain: texture, filter: shadowFor(depth, shadow, true) }))
  return g
}

export function createCloud(o) {
  const { width = 280, height = 24, color = '#2a4467', seed = 1, depth = 'sky', shadow = 1, texture = 0.6 } = o
  const rnd = seeded(seed), top = [], bot = []
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, x = (t - 0.5) * width, s = Math.sin(Math.PI * t)
    top.push([x, -height * Math.pow(s, 0.7) * (0.8 + rnd() * 0.35)])
    bot.unshift([x, height * 0.3 * s + (rnd() - 0.5) * 2])
  }
  const g = root('cloud', o)
  g.append(piece(blob([...top, ...bot]), vary(color, rnd, 0.015), { grain: texture, filter: shadowFor(depth, shadow) }))
  return g
}

export function createStar(o) {
  const { size = 8, color = C.gold, points = 5, inner = 0.45, faceted = false, depth = 'sky', shadow = 1, texture = 0, seed = 1 } = o
  const rnd = seeded(seed), P = []
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points, r = (i % 2 ? size * inner : size) * (0.9 + rnd() * 0.2)
    P.push([Math.cos(a) * r, Math.sin(a) * r])
  }
  const g = root('star', o)
  const body = h('g', { filter: depth ? shadowFor(depth, shadow) : null })
  body.append(piece(poly(P), vary(color, rnd, 0.04), { grain: texture }))
  // folded star: one half of every point turned away from the light
  if (faceted) for (let i = 0; i < P.length; i += 2) body.append(facet([[0, 0], P[i], P[(i + 1) % P.length]], 0.2))
  g.append(body)
  return g
}

// angle sweep flags for an arc around `c` from a to b passing through `via`
function arcFlags(c, a, b, via) {
  const ang = (p) => Math.atan2(p[1] - c[1], p[0] - c[0])
  const fwd = (x, y) => ((y - x) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)
  const toB = fwd(ang(a), ang(b)), viaPos = fwd(ang(a), ang(via)) < toB
  const span = viaPos ? toB : 2 * Math.PI - toB
  return `${span > Math.PI ? 1 : 0} ${viaPos ? 1 : 0}`
}

export function createMoon(o) {
  const { r = 54, color = C.gold, depth = 'sky', shadow = 1, texture = 0.8, seed = 2 } = o
  const rnd = seeded(seed), g = root('moon', o)
  // the bite: a second circle up and to the right
  const c2 = [r * 0.46, -r * 0.3], r2 = r * 0.88, d = Math.hypot(...c2)
  const a = (r * r - r2 * r2 + d * d) / (2 * d), hh = Math.sqrt(r * r - a * a)
  const ux = c2[0] / d, uy = c2[1] / d
  const I1 = [a * ux - hh * uy, a * uy + hh * ux], I2 = [a * ux + hh * uy, a * uy - hh * ux]
  const outer = arcFlags([0, 0], I1, I2, [-ux * r, -uy * r]), inner = arcFlags(c2, I2, I1, [c2[0] - ux * r2, c2[1] - uy * r2])
  const crescent = `M${pt(I1)}A${n1(r)} ${n1(r)} 0 ${outer} ${pt(I2)}A${n1(r2)} ${n1(r2)} 0 ${inner} ${pt(I1)}Z`
  g.append(h('circle', { r: r * 3.2, fill: 'url(#glow-moon)' }))
  const body = h('g', { filter: shadowFor(depth, shadow * 1.4, true) })
  body.append(piece(crescent, vary(color, rnd, 0.01), { grain: texture }))
  body.append(h('g', { transform: `translate(${n1(-r * 0.07)} ${n1(r * 0.05)}) scale(0.82)`, filter: cut(THIN) },
    piece(crescent, shade(color, 0.09, -0.05), { grain: texture })))
  g.append(body)
  return g
}

// ---------------- mountains ----------------
export function createMountain(o) {
  const { width = 400, height = 220, color = C.mountain, snow = C.snow, snowline = 0.36, depth = 'mountain', shadow = 1,
    texture = 0.75, seed = 1, skirt = 500, shadeAmt = 0.22 } = o
  const rnd = seeded(seed), g = root('mountain', o), body = h('g', { filter: shadowFor(depth, shadow, true) })
  g.append(body)
  const hw = width / 2, P = [(rnd() - 0.5) * width * 0.18, -height]
  // each flank runs from the peak to the foot, kinked the way scissors kink
  const flank = (sx) => {
    const n = 3 + Math.floor(rnd() * 3), pts = []
    for (let i = 1; i < n; i++) {
      const t = i / n + (rnd() - 0.5) * 0.08
      pts.push([lerp(P[0], sx * hw, t) + (rnd() - 0.5) * width * 0.05, lerp(P[1], 0, Math.pow(t, 0.85)) + (rnd() - 0.5) * height * 0.09])
    }
    return pts
  }
  const L = flank(-1), R = flank(1)
  body.append(piece(poly(waver([[-hw - 4, 0], ...[...L].reverse(), P, ...R, [hw + 4, 0], [hw + 4, skirt], [-hw - 4, skirt]], rnd, 26, 1.3)),
    vary(color, rnd, 0.018), { grain: texture }))
  // snow cap with a ragged hem that drips down the gullies
  const s = snowline * (0.8 + rnd() * 0.4)
  const eL = along([P, ...L, [-hw, 0]], s), eR = along([P, ...R, [hw, 0]], s * (0.75 + rnd() * 0.45))
  const l0 = eL[eL.length - 1], r0 = eR[eR.length - 1], n = 4 + Math.floor(rnd() * 4), hem = []
  for (let i = 1; i < n; i++) {
    const k = i / n
    hem.push([lerp(r0[0], l0[0], k) + (rnd() - 0.5) * 8, lerp(r0[1], l0[1], k) + (i % 2 ? height * (0.05 + rnd() * 0.1) : -height * rnd() * 0.04)])
  }
  body.append(piece(poly([...eR, ...hem, ...eL.slice(1).reverse()]), vary(snow, rnd, 0.01), { grain: texture * 0.6, filter: cut(THIN) }))
  // the face turned from the light, right of a crease from the peak
  const crease = [[P[0] + width * 0.04, P[1] + height * 0.3], [P[0] + width * (0.06 + rnd() * 0.08), P[1] + height * 0.66], [P[0] + width * (0.1 + rnd() * 0.1), skirt]]
  body.append(facet([P, ...R, [hw + 4, 0], [hw + 4, skirt], ...crease.reverse()], shadeAmt))
  return g
}

// ---------------- trees ----------------
function pineTiers(rnd, height, width, detail, count) {
  const n = count ?? (detail >= 2 ? 6 + Math.floor(rnd() * 2) : detail === 1 ? 4 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 2))
  const base = -height * 0.12, step = (height * 0.88) / (n + 0.8), out = []
  for (let i = 0; i < n; i++) {
    const yb = base - i * step * (1 - i * 0.02)
    const ya = i === n - 1 ? -height : Math.max(-height, yb - step * (1.8 + rnd() * 0.3))
    const k = 1 - i / (n + 0.4)
    out.push({ yb, ya, hw: (width / 2) * (0.25 + 0.75 * k) * (0.92 + rnd() * 0.16), step })
  }
  return out
}

// One tier of boughs: a serrated skirt, snow along its shoulders, its right side in shade.
function bough(t, rnd, { color, snow, detail, texture, lean = 0, shadeAmt = 0.22 }) {
  const { yb, ya, hw, step } = t
  const ax = (rnd() - 0.5) * hw * 0.12 + lean, A = [ax, ya]
  const droop = step * (0.18 + rnd() * 0.22)
  const hwl = hw * (0.94 + rnd() * 0.12), hwr = hw * (0.94 + rnd() * 0.12)
  const RT = [hwr, yb + droop], LT = [-hwl, yb + droop * (0.8 + rnd() * 0.4)]
  const RM = [lerp(ax, hwr, 0.55) + rnd() * 3, lerp(ya, yb, 0.62) - rnd() * 3]
  const LM = [lerp(ax, -hwl, 0.55) - rnd() * 3, lerp(ya, yb, 0.62) - rnd() * 3]
  const teeth = detail >= 2 ? 5 + Math.floor(rnd() * 3) : detail === 1 ? 3 + Math.floor(rnd() * 3) : 2 + Math.floor(rnd() * 2)
  const hem = []
  for (let j = 1; j < teeth; j++) {
    hem.push([lerp(hwr, -hwl, j / teeth) + (rnd() - 0.5) * 4, yb - step * (0.12 + rnd() * 0.18)])
    if (j < teeth - 1) hem.push([lerp(hwr, -hwl, (j + 0.5) / teeth) + (rnd() - 0.5) * 5, yb + droop * (0.4 + rnd() * 0.6)])
  }
  const g = h('g', { filter: detail ? cut(TIER) : null })
  g.append(piece(poly([A, RM, RT, ...hem, LT, LM]), vary(color, rnd, 0.03), { grain: detail ? texture : 0 }))
  if (snow > 0) {
    const s = Math.min(0.8, 0.2 + snow * 0.45 * (0.75 + rnd() * 0.5))
    const eR = along([A, RM, RT], s * (0.85 + rnd() * 0.3)), eL = along([A, LM, LT], s)
    const r0 = eR[eR.length - 1], l0 = eL[eL.length - 1], m = 2 + Math.floor(rnd() * 3) + (detail >= 2 ? 1 : 0)
    let d = 'M' + pt(A) + eR.slice(1).map((p) => 'L' + pt(p)).join(''), prev = r0
    for (let q = 1; q <= m; q++) {
      const k = q / m
      const end = q === m ? l0 : [lerp(r0[0], l0[0], k) + (rnd() - 0.5) * 4, lerp(r0[1], l0[1], k) + (rnd() - 0.35) * step * 0.22]
      d += 'Q' + pt([(prev[0] + end[0]) / 2, (prev[1] + end[1]) / 2 + step * (0.08 + rnd() * 0.14)]) + ' ' + pt(end)
      prev = end
    }
    d += eL.slice(0, -1).reverse().map((p) => 'L' + pt(p)).join('') + 'Z'
    g.append(piece(d, vary(C.snow, rnd, 0.012), { grain: detail ? texture * 0.6 : 0, filter: detail >= 2 ? cut(THIN) : null }))
  }
  const crease = [ax * 0.4 + hw * 0.1, yb - step * 0.05]
  g.append(facet([A, RM, RT, ...hem.filter((p) => p[0] > crease[0]), crease], shadeAmt))
  return { g, A, RT, LT }
}

export function createPineTree(o) {
  const { height = 200, width = height * 0.55, color = C.forest, snow = 0.5, detail = 1, tiers, depth = 'forestMid',
    shadow = 1, texture = 0.85, seed = 1, lean = 0, shadeAmt = 0.22 } = o
  const rnd = seeded(seed), g = root('pine', o), body = h('g', { filter: shadowFor(depth, shadow) })
  g.append(body)
  const tw = width * 0.07 + 2
  body.append(piece(poly(jitter([[-tw / 2, 4], [-tw * 0.4, -height * 0.16], [tw * 0.4, -height * 0.16], [tw / 2, 4]], rnd, 1)), vary(C.bark, rnd), { grain: detail ? texture : 0 }))
  for (const t of pineTiers(rnd, height, width, detail, tiers)) body.append(bough(t, rnd, { color, snow, detail, texture, lean, shadeAmt }).g)
  return g
}

export function createChristmasTree(o) {
  const { height = 320, width = 210, color = C.forest, seed = 12, depth = 'deco', shadow = 1, texture = 0.85 } = o
  const rnd = seeded(seed), g = root('christmas-tree', o)
  const body = h('g', { filter: shadowFor(depth, shadow) }), glow = h('g', { class: 'paper-glow' })
  g.append(body, glow)
  body.append(piece(poly([[-9, 6], [-7, -height * 0.16], [7, -height * 0.16], [9, 6]]), C.bark, { grain: texture }))
  const tiers = pineTiers(rnd, height, width, 2, 6), balls = [C.burgundy, C.gold, '#a8323d', C.cream, '#b8434c', C.gold]
  tiers.forEach((t, i) => {
    body.append(bough(t, rnd, { color, snow: 0.22, detail: 2, texture, shadeAmt: 0.2 }).g)
    const hwAt = (y) => t.hw * Math.max(0, (y - t.ya) / (t.yb - t.ya))
    // a paper chain swagged across the tier
    if (i < tiers.length - 1) {
      const yg = t.yb - t.step * (0.5 + rnd() * 0.15), w0 = hwAt(yg) * 0.9
      const p0 = [-w0, yg - rnd() * 6], p2 = [w0, yg + 5 + rnd() * 6], p1 = [0, Math.max(p0[1], p2[1]) + t.step * 0.32]
      const col = i % 2 ? C.gold : C.cream, beads = []
      for (let k = 0; k <= 12; k++) {
        const s = k / 12, a = (1 - s) ** 2, b = 2 * s * (1 - s), c = s * s
        beads.push(h('circle', { cx: n1(a * p0[0] + b * p1[0] + c * p2[0]), cy: n1(a * p0[1] + b * p1[1] + c * p2[1]), r: 2.6, fill: col }))
      }
      body.append(h('g', { filter: cut(THIN) },
        h('path', { d: `M${pt(p0)}Q${pt(p1)} ${pt(p2)}`, fill: 'none', stroke: shade(col, -0.08), 'stroke-width': 2 }), beads))
    }
    // baubles hanging in the lower part of the tier
    const nb = i === tiers.length - 1 ? 1 : 2 + Math.floor(rnd() * 2)
    for (let k = 0; k < nb; k++) {
      const y = t.yb - t.step * (0.12 + rnd() * 0.45), x = (rnd() * 2 - 1) * hwAt(y) * 0.78, r = 5.5 + rnd() * 3.5
      const col = balls[Math.floor(rnd() * balls.length)]
      body.append(h('g', { filter: cut(THIN), transform: `translate(${n1(x)} ${n1(y)})` },
        h('rect', { x: -2, y: -r - 3, width: 4, height: 4, fill: C.gold }),
        piece(blob(Array.from({ length: 10 }, (_, q) => [Math.cos(q * 0.628) * r, Math.sin(q * 0.628) * r])), col, { grain: 0.5 }),
        h('path', { d: `M${n1(-r * 0.6)} ${n1(-r * 0.2)}Q${n1(-r * 0.5)} ${n1(-r * 0.7)} ${n1(-r * 0.05)} ${n1(-r * 0.75)}`, fill: 'none', stroke: '#fff4dc', 'stroke-width': 1.4, opacity: 0.7 })))
    }
    // a few warm bulbs
    for (let k = 0; k < 3 + Math.floor(rnd() * 3); k++) {
      const y = t.yb - t.step * (0.1 + rnd() * 0.7), x = (rnd() * 2 - 1) * hwAt(y) * 0.85
      body.append(h('circle', { cx: n1(x), cy: n1(y), r: 2.3, fill: '#ffe1a0' }))
      glow.append(h('circle', { cx: n1(x), cy: n1(y), r: 13, fill: 'url(#glow-warm)', opacity: 0.55 }))
    }
  })
  body.append(createStar({ y: -height - 6, size: 24, inner: 0.48, faceted: true, depth: { blur: 3, dist: 2.5, opacity: 0.45 }, texture: 0.6, seed: seed + 1 }))
  glow.append(h('circle', { cy: -height - 6, r: 70, fill: 'url(#glow-warm)', opacity: 0.55 }))
  return g
}

// ---------------- snow, rocks, plants ----------------
export function createSnowbank(o) {
  const { width = 600, height = 70, color = C.snow, back = '#dbe2ea', humps, depth = 'ground', shadow = 1, texture = 0.75, seed = 1, skirt = 320 } = o
  const rnd = seeded(seed), g = root('snowbank', o)
  const outline = (lift) => {
    const n = humps ?? 2 + Math.floor(rnd() * 3), ph = rnd() * 6, pts = []
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, env = Math.sin(Math.PI * (0.06 + t * 0.88))
      pts.push([lerp(-width / 2, width / 2, t), -height * lift * (0.45 + 0.55 * env) * (0.8 + 0.2 * Math.sin(t * n * Math.PI * 2 + ph)) + (rnd() - 0.5) * 3])
    }
    return blob([...pts, [width / 2 + 24, skirt], [-width / 2 - 24, skirt]])
  }
  // a bluer sheet peeking over the top, then the white bank in front
  if (back) g.append(piece(outline(1.14), vary(back, rnd, 0.01), { grain: texture, filter: shadowFor(depth, shadow * 0.7) }))
  g.append(piece(outline(1), vary(color, rnd, 0.008), { grain: texture, filter: shadowFor(depth, shadow, true) }))
  return g
}

export function createRock(o) {
  const { size = 30, color = '#5d6b78', snow = 0.6, depth = 'ground', shadow = 1, texture = 0.8, seed = 1 } = o
  const rnd = seeded(seed), g = root('rock', o), body = h('g', { filter: shadowFor(depth, shadow) })
  g.append(body)
  const w = size * (1 + rnd() * 0.5), hh = size * (0.6 + rnd() * 0.3)
  const P = jitter([[-w / 2, 3], [-w / 2 + 3, -hh * 0.45], [-w * 0.25, -hh * 0.92], [w * 0.05, -hh], [w * 0.32, -hh * 0.84], [w / 2, -hh * 0.35], [w / 2 - 2, 3]], rnd, 2.5)
  const mid = [w * 0.04, -hh * 0.45]
  body.append(piece(poly(P), vary(color, rnd, 0.03), { grain: texture }))
  body.append(h('path', { d: poly([P[1], P[2], P[3], mid, [-w * 0.3, -hh * 0.2]]), fill: '#fff8ec', opacity: 0.1 }))
  body.append(facet([P[3], P[4], P[5], P[6], [w * 0.1, 3], mid], 0.26))
  if (snow) body.append(piece(blob([[-w * 0.32, -hh * 0.78], [-w * 0.26, -hh * 1.04], [w * 0.05, -hh * 1.1], [w * 0.36, -hh * 0.9], [w * 0.4, -hh * 0.7], [w * 0.12, -hh * 0.76], [-w * 0.1, -hh * 0.66]]),
    C.snow, { grain: 0.5, filter: cut(THIN) }))
  return g
}

// a round lump with a needled edge
const lump = (cx, cy, r, rnd, k = 16) => Array.from({ length: k }, (_, q) => {
  const a = (q / k) * Math.PI * 2, rr = r * (q % 2 ? 0.86 : 1) * (0.94 + rnd() * 0.12)
  return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]
})

export function createBush(o) {
  const { size = 40, color = C.pine, snow = 0.6, berries = 0, depth = 'ground', shadow = 1, texture = 0.8, seed = 1 } = o
  const rnd = seeded(seed), g = root('bush', o), body = h('g', { filter: shadowFor(depth, shadow) })
  g.append(body)
  const lumps = Array.from({ length: 4 + Math.floor(rnd() * 3) }, () => {
    const r = size * (0.3 + rnd() * 0.22)
    return [(rnd() - 0.5) * size * 1.1, -r * 0.75 - rnd() * size * 0.25, r]
  }).sort((a, b) => a[1] - b[1])
  lumps.forEach(([cx, cy, r], i) => {
    const lg = h('g', { filter: cut(THIN) })
    lg.append(piece(poly(lump(cx, cy, r, rnd)), vary(i % 2 ? color : C.forest, rnd, 0.04), { grain: texture }))
    lg.append(facet([[cx, cy - r], [cx + r, cy], [cx, cy + r]], 0.2))
    if (snow && i < 2 + snow * 2) lg.append(piece(blob([[cx - r * 0.85, cy - r * 0.35], [cx - r * 0.6, cy - r * 0.95], [cx, cy - r * 1.08], [cx + r * 0.65, cy - r * 0.9], [cx + r * 0.8, cy - r * 0.4], [cx + r * 0.2, cy - r * 0.55], [cx - r * 0.3, cy - r * 0.45]]),
      C.snow, { grain: 0.5 }))
    body.append(lg)
  })
  for (let i = 0; i < berries; i++) {
    const [cx, cy, r] = lumps[Math.floor(rnd() * lumps.length)], a = rnd() * Math.PI * 2, bx = cx + Math.cos(a) * r * 0.6, by = cy + Math.sin(a) * r * 0.5
    for (let k = 0; k < 3; k++) body.append(h('circle', { cx: n1(bx + (k - 1) * 3.4), cy: n1(by + (k === 1 ? -3 : 0)), r: 2.6, fill: '#a3242f' }))
  }
  return g
}

// a holly sprig: spiky leaves fanned out round a bunch of berries
export function createHolly(o) {
  const { size = 36, depth = 'fore', shadow = 1, texture = 0.8, seed = 1 } = o
  const rnd = seeded(seed), g = root('holly', o), body = h('g', { filter: shadowFor(depth, shadow) })
  g.append(body)
  const leaves = 3 + Math.floor(rnd() * 2)
  for (let i = 0; i < leaves; i++) {
    const ang = -150 + (i / (leaves - 1)) * 120 + (rnd() - 0.5) * 16, len = size * (0.85 + rnd() * 0.3), wid = len * 0.34, pts = []
    for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push([t * len, -wid * Math.sin(Math.PI * t) * (k % 2 ? 0.62 : 1)]) }
    for (let k = 6; k >= 0; k--) { const t = k / 6; pts.push([t * len, wid * Math.sin(Math.PI * t) * (k % 2 ? 0.62 : 1)]) }
    body.append(h('g', { transform: `rotate(${n1(ang)})`, filter: cut(THIN) },
      piece(poly(jitter(pts, rnd, 1)), vary(i % 2 ? C.pine : '#2e5a40', rnd, 0.04), { grain: texture }),
      h('path', { d: `M2 0L${n1(len - 4)} 0`, stroke: C.sage, 'stroke-width': 1.1, opacity: 0.7 }),
      facet([[0, 0], [len, 0], [len * 0.5, wid]], 0.18)))
  }
  for (let k = 0; k < 3 + Math.floor(rnd() * 2); k++) {
    const bx = (rnd() - 0.5) * size * 0.35, by = (rnd() - 0.5) * size * 0.25, r = size * 0.1
    body.append(h('g', { filter: cut(THIN) }, h('circle', { cx: n1(bx), cy: n1(by), r: n1(r), fill: '#a8222e' }),
      h('circle', { cx: n1(bx - r * 0.35), cy: n1(by - r * 0.35), r: n1(r * 0.28), fill: '#f1c9b8', opacity: 0.8 })))
  }
  return g
}

// a pine bough reaching in from the edge of the stage: comb-cut fronds either side of a stem
export function createBranch(o) {
  const { length = 260, bend = 0.1, color = C.pine, snow = 0.5, depth = 'fore', shadow = 1, texture = 0.85, seed = 7 } = o
  const rnd = seeded(seed), g = root('branch', o), body = h('g', { filter: shadowFor(depth, shadow) })
  g.append(body)
  const frond = (P, len, width, col) => {
    const n = Math.max(6, Math.round(len / 7)), up = [], down = []
    for (let k = 0; k <= n; k++) {
      const t = k / n, [x, y] = P(t), [x2, y2] = P(Math.min(1, t + 0.01))
      const tl = Math.hypot(x2 - x, y2 - y) || 1, tx = (x2 - x) / tl, ty = (y2 - y) / tl, nx = ty, ny = -tx
      const w = width * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.92)) * (0.85 + rnd() * 0.3)
      const fx = tx * w * 0.6, fy = ty * w * 0.6
      up.push([x + nx * w + fx, y + ny * w + fy], [x + nx * w * 0.22 + tx * 3, y + ny * w * 0.22 + ty * 3])
      down.push([x - nx * w + fx, y - ny * w + fy], [x - nx * w * 0.22 + tx * 3, y - ny * w * 0.22 + ty * 3])
    }
    return piece(poly([P(0), ...up, P(1), ...down.reverse()]), vary(col, rnd, 0.04), { grain: texture, filter: cut(THIN) })
  }
  const stem = (t) => [t * length, -Math.sin(Math.PI * t) * bend * length]
  // side shoots first so the main bough lies over them
  for (const [t0, side] of [[0.22, 1], [0.42, -1], [0.62, 1], [0.78, -1]]) {
    const [sx, sy] = stem(t0), a = side * (0.6 + rnd() * 0.25) - bend, l = length * (0.3 + rnd() * 0.12)
    body.append(frond((t) => [sx + Math.cos(a) * t * l, sy - Math.sin(a) * t * l - Math.sin(Math.PI * t) * l * 0.08], l, length * 0.05, rnd() < 0.5 ? color : C.forest))
  }
  body.append(frond(stem, length, length * 0.075, color))
  body.append(frond((t) => { const [x, y] = stem(t * 0.92); return [x, y - 2] }, length * 0.92, length * 0.04, C.sage))
  body.append(h('path', { d: 'M' + Array.from({ length: 11 }, (_, k) => pt(stem(k / 10))).join('L'), fill: 'none', stroke: C.bark, 'stroke-width': 2.4, 'stroke-linecap': 'round' }))
  for (let k = 0; k < Math.round(snow * 7); k++) {
    const [x, y] = stem(0.15 + rnd() * 0.75), r = 5 + rnd() * 7
    body.append(piece(blob([[x - r, y], [x - r * 0.7, y - r * 0.8], [x, y - r], [x + r * 0.8, y - r * 0.7], [x + r, y - r * 0.05], [x, y - r * 0.3]]), C.snow, { grain: 0.5, filter: cut(THIN) }))
  }
  return g
}

export function createTuft(o) {
  const { size = 18, color = C.sage, seed = 1, depth = 'ground', shadow = 0.6 } = o
  const rnd = seeded(seed), g = root('tuft', o), blades = []
  for (let k = 0; k < 5; k++) {
    const bx = (k - 2) * size * 0.12, lean = (k - 2) * size * 0.18 + (rnd() - 0.5) * 4, hh = size * (0.6 + rnd() * 0.5)
    blades.push(poly([[bx - 1.4, 2], [bx + lean, -hh], [bx + 1.4, 2]]))
  }
  g.append(h('g', { filter: shadowFor(depth, shadow) }, h('path', { d: blades.join(''), fill: vary(color, rnd, 0.05) })))
  return g
}

// ---------------- structures ----------------
// horizontal planks, as darker scored lines across a wall
function planks(x0, x1, y0, y1, gap, color, clip) {
  let d = ''
  for (let y = y1 - gap; y > y0; y -= gap) {
    const [a, b] = clip ? clip(y) : [x0, x1]
    if (b - a > 4) d += `M${n1(a)} ${n1(y)}L${n1(b)} ${n1(y)}`
  }
  return h('path', { d, stroke: color, 'stroke-width': 1.3, opacity: 0.55, fill: 'none' })
}

function windowPane(x, y, w, hh, rnd) {
  return h('g', { filter: cut(THIN) },
    piece(poly(jitter([[x - 4, y - 4], [x + w + 4, y - 4], [x + w + 4, y + hh + 4], [x - 4, y + hh + 4]], rnd, 0.8)), C.cream, { grain: 0.6 }),
    h('rect', { x, y, width: w, height: hh, fill: '#e29a45' }),
    h('rect', { x: x + 3, y: y + 3, width: w - 6, height: hh - 6, fill: '#f6cf7e' }),
    h('path', { d: `M${x + w / 2} ${y}L${x + w / 2} ${y + hh}M${x} ${y + hh / 2}L${x + w} ${y + hh / 2}`, stroke: C.cream, 'stroke-width': 2.6 }),
    piece(blob([[x - 7, y + hh + 3], [x - 5, y + hh - 2], [x + w / 2, y + hh - 1], [x + w + 5, y + hh - 2], [x + w + 7, y + hh + 3], [x + w / 2, y + hh + 6]]), C.snow, { grain: 0.4 }))
}

function wreath(cx, cy, r, rnd) {
  const ring = (rr) => `M${n1(cx - rr)} ${cy}a${rr} ${rr} 0 1 0 ${2 * rr} 0a${rr} ${rr} 0 1 0 ${-2 * rr} 0Z`
  return h('g', { filter: cut(THIN) },
    h('path', { d: poly(lump(cx, cy, r, rnd, 18)) + ring(r * 0.52), fill: vary(C.forest, rnd, 0.03), 'fill-rule': 'evenodd' }),
    [0.5, 1.7, 2.6, 3.9, 5.1].map((a) => h('circle', { cx: n1(cx + Math.cos(a) * r * 0.78), cy: n1(cy + Math.sin(a) * r * 0.78), r: 1.6, fill: '#b0262f' })),
    h('path', { d: `M${cx} ${cy + r * 0.6}l-5 -4l0 7zM${cx} ${cy + r * 0.6}l5 -4l0 7z`, fill: '#b0262f' }))
}

export function createCottage(o) {
  const { seed = 3, depth = 'structure', shadow = 1, texture = 0.85 } = o
  const rnd = seeded(seed), g = root('cottage', o)
  const body = h('g', { filter: shadowFor(depth, shadow) }), glow = h('g', { class: 'paper-glow' })
  g.append(body, glow)
  const J = (pts, a = 1.4) => jitter(pts, rnd, a), add = (...k) => body.append(...k)
  const lit = shade(C.burgundy, 0.04), dark = shade(C.burgundy, -0.08), board = '#3b2a22'
  // chimney first, so the roof snow buries its foot; smoke drifting off it
  add(h('g', { filter: cut(THIN) },
    piece(poly(J([[198, -126], [198, -196], [224, -196], [224, -120]])), '#5a3a33', { grain: texture }),
    h('path', { d: 'M198 -184L224 -184M198 -172L224 -172M198 -160L224 -160M211 -196L211 -184M205 -184L205 -172M217 -172L217 -160', stroke: '#3f2823', 'stroke-width': 1.2 }),
    piece(blob([[192, -194], [196, -204], [210, -207], [222, -204], [230, -196], [222, -192], [210, -195]]), C.snow, { grain: 0.4 })))
  ;[[214, -220, 8, 0.32], [224, -242, 11, 0.24], [240, -266, 14, 0.16], [262, -290, 17, 0.09]].forEach(([cx, cy, r, op]) =>
    add(h('path', { d: blob(Array.from({ length: 8 }, (_, q) => [cx + Math.cos(q * 0.785) * r * (0.8 + rnd() * 0.3), cy + Math.sin(q * 0.785) * r * 0.75])), fill: '#efe9dc', opacity: op })))
  // side wall, turned from the light
  add(piece(poly(J([[126, 2], [126, -96], [254, -96], [254, 2]])), dark, { grain: texture }))
  add(planks(128, 252, -94, 0, 11, shade(dark, -0.07)))
  for (const wx of [146, 204]) add(windowPane(wx, -74, 30, 36, rnd))
  // roof board, then the snow lying deep on it, with icicles along the eave
  add(piece(poly(J([[60, -166], [196, -166], [264, -92], [120, -92]])), board, { grain: texture }))
  add(piece(blob([[52, -170], [80, -175], [110, -172], [140, -176], [170, -172], [200, -175], [236, -134], [272, -92], [262, -82], [240, -86], [216, -80], [190, -86], [164, -81], [140, -87], [116, -84], [90, -120]]),
    C.snow, { grain: texture * 0.6, filter: cut(THIN) }))
  let ice = ''
  for (let x = 124; x < 262; x += 9 + rnd() * 8) ice += poly([[x - 2.5, -86], [x + 2.5, -86], [x + (rnd() - 0.5) * 2, -76 + rnd() * -2 + rnd() * 12]])
  add(h('path', { d: ice, fill: C.ice, opacity: 0.9 }))
  // front gable, catching the light
  add(piece(poly(J([[0, 2], [0, -96], [62, -160], [126, -96], [126, 2]])), lit, { grain: texture }))
  add(planks(2, 124, -158, 0, 11, shade(lit, -0.1), (y) => y > -96 ? [2, 124] : [62 - (62 * (y + 160)) / 64 + 3, 62 + (62 * (y + 160)) / 64 - 3]))
  add(piece(poly([[-12, -88], [62, -170], [138, -88], [130, -84], [62, -160], [-4, -84]]), board, { grain: texture }))
  add(h('g', { filter: cut(THIN) }, piece(poly(waver([[-20, -80], [-16, -90], [62, -182], [142, -90], [146, -80], [136, -78], [130, -84], [62, -164], [-6, -84], [-12, -77]], rnd, 12, 1.4)),
    C.snow, { grain: 0.5 })))
  // round window in the gable
  add(h('g', { filter: cut(THIN) }, h('circle', { cx: 62, cy: -124, r: 14, fill: C.cream }), h('circle', { cx: 62, cy: -124, r: 10, fill: '#f6cf7e' }),
    h('path', { d: 'M52 -124L72 -124M62 -134L62 -114', stroke: C.cream, 'stroke-width': 2.2 })))
  // door, with a wreath
  const arch = (x0, w, hh) => `M${x0} 2L${x0} ${-hh + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x0 + w} ${-hh + w / 2}L${x0 + w} 2Z`
  add(h('g', { filter: cut(THIN) }, piece(arch(30, 38, 64), C.cream, { grain: 0.5 }), piece(arch(34, 30, 60), '#3c241b', { grain: texture }),
    h('path', { d: 'M41 -50L41 2M49 -54L49 2M57 -50L57 2', stroke: '#2a1811', 'stroke-width': 1.2 }), h('circle', { cx: 58, cy: -24, r: 1.8, fill: C.gold })))
  add(wreath(49, -38, 9, rnd))
  add(windowPane(80, -70, 30, 34, rnd))
  // snow heaped along the foot of the walls
  add(piece(blob([[-14, 6], [-10, -6], [20, -9], [60, -5], [100, -10], [140, -7], [190, -11], [240, -6], [262, -2], [262, 8], [120, 10]]), C.snow, { grain: 0.5, filter: cut(THIN) }))
  // warm light in the windows
  for (const [cx, cy, r] of [[161, -56, 52], [219, -56, 52], [95, -53, 46], [62, -124, 34]]) glow.append(h('circle', { cx, cy, r, fill: 'url(#glow-window)', opacity: 0.75 }))
  return g
}

export function createFence(o) {
  const { length = 300, posts = 8, height = 46, slope = 0, color = C.kraft, seed = 9, depth = 'structure', shadow = 1, texture = 0.85 } = o
  const rnd = seeded(seed), g = root('fence', o), body = h('g', { filter: shadowFor(depth, shadow) })
  g.append(body)
  const yAt = (x) => (slope * x) / length
  for (const ry of [-height * 0.32, -height * 0.68]) {
    body.append(piece(poly(waver([[-8, ry + yAt(-8) - 3], [length + 8, ry + yAt(length + 8) - 3], [length + 8, ry + yAt(length + 8) + 3.5], [-8, ry + yAt(-8) + 3.5]], rnd, 20, 0.8)),
      vary(shade(color, -0.05), rnd, 0.03), { grain: texture, filter: cut(THIN) }))
  }
  // snow along the top rail
  const top = -height * 0.68 - 3, sn = [], under = []
  for (let x = -10; x <= length + 10; x += 14) {
    sn.push([x, top + yAt(x) - 2 - rnd() * 3.5])
    under.unshift([x, top + yAt(x) + 1.5 + (rnd() < 0.2 ? 4 : 0)])
  }
  body.append(piece(blob([...sn, ...under]), C.snow, { grain: 0.4 }))
  for (let i = 0; i < posts; i++) {
    const px = (i / (posts - 1)) * length + (rnd() - 0.5) * 6, py = yAt(px), ph = height * (0.92 + rnd() * 0.16), pw = 8 + rnd() * 2
    body.append(h('g', { filter: cut(THIN) },
      piece(poly(jitter([[px - pw / 2, py + 5], [px - pw / 2, py - ph + 5], [px + (rnd() - 0.5) * 2, py - ph], [px + pw / 2, py - ph + 4], [px + pw / 2, py + 5]], rnd, 0.8)), vary(color, rnd, 0.05), { grain: texture }),
      h('path', { d: `M${n1(px - 1)} ${n1(py - ph + 10)}L${n1(px - 1.5)} ${n1(py)}`, stroke: shade(color, -0.12), 'stroke-width': 0.9, opacity: 0.6 }),
      piece(blob([[px - pw / 2 - 2.5, py - ph + 6], [px - pw / 2, py - ph], [px, py - ph - 5], [px + pw / 2 + 1, py - ph - 1], [px + pw / 2 + 2.5, py - ph + 6], [px, py - ph + 3.5]]), C.snow, { grain: 0.4 })))
  }
  return g
}

export function createLamp(o) {
  const { height = 250, seed = 5, depth = 'structure', shadow = 1, texture = 0.8 } = o
  const rnd = seeded(seed), g = root('lamp', o)
  const body = h('g', { filter: shadowFor(depth, shadow) }), glow = h('g', { class: 'paper-glow lamp-glow' })
  g.append(glow, body)
  const T = -height, iron = C.iron, lit = shade(iron, 0.07)
  body.append(piece(poly([[-17, 3], [-15, -9], [-10, -13], [-9, -26], [9, -26], [10, -13], [15, -9], [17, 3]]), iron, { grain: texture }))
  body.append(piece(poly([[-5, -26], [-3.6, T + 46], [3.6, T + 46], [5, -26]]), lit, { grain: texture }))
  for (const cy of [-height * 0.42, T + 50]) body.append(h('rect', { x: -7, y: n1(cy), width: 14, height: 6, rx: 2, fill: iron }))
  // scrolled arms under the lantern
  body.append(h('path', { d: `M0 ${T + 60}C-14 ${T + 58} -18 ${T + 44} -10 ${T + 40}M0 ${T + 60}C14 ${T + 58} 18 ${T + 44} 10 ${T + 40}`, fill: 'none', stroke: iron, 'stroke-width': 2.6 }))
  // lantern: cup, glowing glass, roof, finial
  body.append(piece(poly([[-7, T + 46], [-15, T + 37], [15, T + 37], [7, T + 46]]), iron, { grain: texture }))
  body.append(h('path', { d: poly([[-15, T + 37], [-18, T + 8], [18, T + 8], [15, T + 37]]), fill: '#f0b55c' }))
  body.append(h('path', { d: poly([[-10, T + 33], [-12, T + 12], [12, T + 12], [10, T + 33]]), fill: '#fde6a8' }))
  body.append(h('path', { d: `M-6 ${T + 9}L-5 ${T + 37}M6 ${T + 9}L5 ${T + 37}`, stroke: iron, 'stroke-width': 1.8 }))
  body.append(piece(poly([[-25, T + 10], [0, T - 13], [25, T + 10]]), iron, { grain: texture }))
  body.append(h('circle', { cy: T - 16, r: 3.5, fill: iron }))
  body.append(piece(blob([[-28, T + 9], [-20, T + 1], [-8, T - 10], [0, T - 15], [10, T - 9], [22, T + 1], [29, T + 9], [12, T + 5], [-10, T + 6]]), C.snow, { grain: 0.4, filter: cut(THIN) }))
  // a ribbon bow tied round the post
  const by = -height * 0.6
  body.append(h('g', { filter: cut(THIN) },
    piece(blob([[0, by], [-14, by - 9], [-17, by + 1], [-12, by + 6]]), C.burgundy, { grain: 0.5 }),
    piece(blob([[0, by], [14, by - 9], [17, by + 1], [12, by + 6]]), C.burgundy, { grain: 0.5 }),
    piece(poly([[-2, by], [-8, by + 22], [-3, by + 19], [1, by + 2]]), shade(C.burgundy, -0.05), { grain: 0.5 }),
    piece(poly([[2, by], [9, by + 20], [4, by + 18], [-1, by + 2]]), shade(C.burgundy, -0.05), { grain: 0.5 }),
    h('circle', { cy: by, r: 3.6, fill: shade(C.burgundy, -0.08) })))
  glow.append(h('circle', { cy: T + 22, r: 130, fill: 'url(#glow-warm)', opacity: 0.5 }), h('circle', { cy: T + 22, r: 42, fill: 'url(#glow-warm)', opacity: 0.8 }))
  return g
}

export function createGift(o) {
  const { width = 30, height = 24, color = C.burgundy, ribbon = C.gold, seed = 1, depth = 'deco', shadow = 0.8, texture = 0.8 } = o
  const rnd = seeded(seed), g = root('gift', o), w = width, hh = height
  g.append(h('g', { filter: shadowFor(depth, shadow) },
    piece(poly(jitter([[-w / 2, 2], [-w / 2, -hh], [w / 2, -hh], [w / 2, 2]], rnd, 1)), vary(color, rnd, 0.03), { grain: texture }),
    piece(poly([[-w / 2 - 2, -hh + 6], [-w / 2 - 2, -hh - 1], [w / 2 + 2, -hh - 1], [w / 2 + 2, -hh + 6]]), shade(color, 0.05), { grain: texture }),
    h('rect', { x: -2.5, y: -hh - 1, width: 5, height: hh + 3, fill: ribbon }),
    h('rect', { x: -w / 2, y: -hh * 0.55, width: w, height: 4, fill: ribbon }),
    facet([[w * 0.1, 2], [w * 0.1, -hh], [w / 2 + 2, -hh], [w / 2, 2]], 0.18),
    piece(blob([[0, -hh - 1], [-10, -hh - 9], [-12, -hh - 2]]), ribbon, { grain: 0.4 }),
    piece(blob([[0, -hh - 1], [10, -hh - 9], [12, -hh - 2]]), ribbon, { grain: 0.4 })))
  return g
}

// The paper mailbox: a little red box on a post, door at the front end, flag on the side.
// The returned group carries .door / .flag (set their transforms to animate) and .slot (local).
export function createMailbox(o) {
  const { height = 200, color = '#9c2f39', seed = 4, depth = 'fore', shadow = 1, texture = 0.85 } = o
  const rnd = seeded(seed), g = root('mailbox', o), body = h('g', { filter: shadowFor(depth, shadow) })
  g.setAttribute('data-hit', 'mailbox')
  g.append(body)
  const yb = -height + 56
  body.append(piece(poly(jitter([[-7, 8], [-6, yb + 4], [6, yb + 4], [7, 8]], rnd, 0.8)), vary(C.kraft, rnd), { grain: texture }))
  body.append(piece(poly([[-30, yb + 2], [30, yb + 2], [25, yb + 10], [-25, yb + 10]]), shade(C.kraft, -0.08), { grain: texture }))
  body.append(piece(`M-52 ${yb}L-52 ${yb - 52}L40 ${yb - 52}Q58 ${yb - 52} 58 ${yb - 34}L58 ${yb}Z`, color, { grain: texture }))
  body.append(h('path', { d: `M-52 ${yb - 15}L58 ${yb - 15}L58 ${yb}L-52 ${yb}Z`, fill: C.ink, opacity: 0.16 }))
  body.append(h('text', { x: 6, y: yb - 24, 'text-anchor': 'middle', 'font-family': 'Fraunces, Georgia, serif', 'font-style': 'italic', 'font-size': 14, fill: C.cream, opacity: 0.92 }, 'Post'))
  const arch = (x0, w, hh) => `M${x0} ${yb}L${x0} ${yb - hh + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x0 + w} ${yb - hh + w / 2}L${x0 + w} ${yb}Z`
  body.append(h('path', { d: arch(-74, 44, 54), fill: '#1c0c10' }))
  const door = h('g', { class: 'mailbox-door', filter: cut(THIN) },
    piece(arch(-76, 46, 56), shade(color, 0.05), { grain: texture }),
    h('rect', { x: -57, y: yb - 50, width: 8, height: 4, rx: 1, fill: C.gold }))
  body.append(door)
  body.append(piece(blob([[-80, yb - 50], [-72, yb - 62], [-40, yb - 61], [-10, yb - 64], [20, yb - 60], [46, yb - 59], [62, yb - 46], [54, yb - 47], [20, yb - 53], [-20, yb - 52], [-62, yb - 51]]),
    C.snow, { grain: 0.4, filter: cut(THIN) }))
  const flag = h('g', { class: 'mailbox-flag', filter: cut(THIN) },
    h('rect', { x: 42, y: yb - 70, width: 4, height: 48, fill: shade(C.gold, -0.1) }),
    piece(poly([[46, yb - 70], [64, yb - 70], [64, yb - 57], [46, yb - 57]]), C.gold, { grain: 0.5 }))
  body.append(flag)
  // a sprig and bow on the post
  body.append(createHolly({ x: -2, y: yb + 30, size: 16, depth: { blur: 2, dist: 1.5, opacity: 0.4 }, seed: seed + 3 }))
  body.append(piece(blob([[-26, 10], [-18, -4], [0, -8], [18, -5], [28, 10]]), C.snow, { grain: 0.5 }))
  Object.assign(g, { door, flag, hinge: yb, pivot: [44, yb - 22], slot: [-53, yb - 26], bounds: [-82, yb - 70, 66, 10] })
  return g
}

// ---------------- ground ----------------
// A trodden path: centreline from near to far with a width at each point, and footprints along it.
export function createPath(o) {
  const { points, widths, color = '#e6dfcf', seed = 4, depth = 'ground', shadow = 0.45, texture = 0.7 } = o
  const rnd = seeded(seed), g = root('path', o), left = [], right = []
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, w = widths[i] / 2
    left.push([p[0] + nx * w + (rnd() - 0.5) * 3, p[1] + ny * w]); right.unshift([p[0] - nx * w + (rnd() - 0.5) * 3, p[1] - ny * w])
  })
  g.append(piece(blob([...left, ...right]), color, { grain: texture, filter: shadowFor(depth, shadow) }))
  const prints = h('g', { fill: '#c3ccd6', opacity: 0.85 })
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i], [x1, y1] = points[i + 1], w = (widths[i] + widths[i + 1]) / 2
    const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (w * 0.3)))
    const ang = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI
    for (let k = 0; k < steps; k++) {
      const t = k / steps, side = (i * 7 + k) % 2 ? 1 : -1, x = lerp(x0, x1, t), y = lerp(y0, y1, t)
      const nx = -(y1 - y0), ny = x1 - x0, nl = Math.hypot(nx, ny) || 1
      prints.append(h('ellipse', { cx: n1(x + (nx / nl) * side * w * 0.12), cy: n1(y + (ny / nl) * side * w * 0.12), rx: n1(w * 0.07), ry: n1(w * 0.035), transform: `rotate(${n1(ang)} ${n1(x + (nx / nl) * side * w * 0.12)} ${n1(y + (ny / nl) * side * w * 0.12)})` }))
    }
  }
  g.append(prints)
  return g
}

// a pool of warm light on the snow
export const createGlow = ({ x, y, rx, ry, opacity = 0.5, fill = 'glow-warm' }) =>
  h('ellipse', { class: 'paper-glow', cx: x, cy: y, rx, ry, fill: `url(#${fill})`, opacity })
