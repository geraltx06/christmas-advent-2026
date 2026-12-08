// The paper Christmas theatre: composes the cut pieces into stacked layers (back to front),
// drives the parallax, and hands the app its mailbox. createDiorama(el) returns the API.
import { createDefs, createPaperLayer, rasterize, h, seeded, C, VIEW } from './paper'
import * as O from './objects'
import { createTheatre } from './theatre'

// [id, parallax]: how strongly each layer follows the pointer
const LAYERS = [
  ['sky', 0.03], ['mountains-far', 0.07], ['mountains-near', 0.11], ['forest-far', 0.16], ['forest-mid', 0.24],
  ['structures', 0.32], ['decorations', 0.36], ['ground', 0.44], ['foreground', 0.62],
]
const SHIFT = 30 // px a layer with parallax 1 moves at the edge of the screen
const BLEED = 24 // px painted past each edge so parallax never shows a seam
const MAILBOX = { x: 1248, y: 866, height: 200 }

function sky(L) {
  const rnd = seeded(101)
  L.add(h('rect', { x: -400, y: -400, width: 2400, height: 1700, fill: '#1a2d48' }),
    O.createSkySheet({ from: 'bottom', edge: 410, color: '#22395a', amp: 16, seed: 2 }),
    O.createSkySheet({ from: 'top', edge: 235, color: C.navy, amp: 18, seed: 3 }),
    O.createCloud({ x: 380, y: 300, width: 320, seed: 4 }), O.createCloud({ x: 1010, y: 262, width: 250, color: '#2d496c', seed: 5 }),
    O.createCloud({ x: 1360, y: 370, width: 300, color: '#284263', seed: 6 }), O.createCloud({ x: 640, y: 405, width: 220, color: '#2d496c', seed: 7 }),
    O.createMoon({ x: 1215, y: 182, r: 54, name: 'moon' }))
  for (let i = 0, placed = 0; placed < 46 && i < 400; i++) {
    const x = 120 + rnd() * 1360, y = 95 + rnd() * rnd() * 380
    if (Math.hypot(x - 1215, y - 182) < 115) continue
    const big = rnd() < 0.3
    L.add(O.createStar({ x, y, size: big ? 6 + rnd() * 4 : 3 + rnd() * 2.5, rotation: rnd() * 30 - 15, faceted: big, points: rnd() < 0.15 ? 4 : 5, inner: rnd() < 0.15 ? 0.35 : 0.45, seed: i }))
    placed++
  }
  const dots = h('g', { fill: C.cream })
  for (let i = 0; i < 80; i++) dots.append(h('circle', { cx: Math.round(-50 + rnd() * 1700), cy: Math.round(80 + rnd() * 380), r: (0.7 + rnd() * 1.1).toFixed(1), opacity: (0.35 + rnd() * 0.5).toFixed(2) }))
  L.add(dots)
}

function range(L, { seed, base, count, from = -120, to = 1720, w = [300, 420], hgt = [180, 260], ...rest }) {
  const rnd = seeded(seed)
  for (let i = 0; i < count; i++) {
    const width = w[0] + rnd() * (w[1] - w[0])
    L.add(O.createMountain({ x: from + ((i + 0.3 + rnd() * 0.4) / count) * (to - from), y: base + rnd() * 10, width, height: hgt[0] + rnd() * (hgt[1] - hgt[0]), seed: seed * 10 + i, ...rest }))
  }
}

function mountains(far, near) {
  range(far, { seed: 21, base: 482, count: 7, hgt: [190, 285], color: '#6f8ba1', snow: '#e3e9ee', shadeAmt: 0.15, depth: 'far' })
  range(far, { seed: 22, base: 515, count: 8, w: [260, 380], hgt: [150, 225], color: C.mountain, snow: '#eceff1', shadeAmt: 0.2 })
  range(near, { seed: 23, base: 552, count: 9, w: [220, 330], hgt: [100, 165], color: '#3e5c78', snowline: 0.3 })
  near.add(O.createSnowbank({ x: 360, y: 612, width: 1300, height: 58, color: '#e3e8ee', back: '#cbd4de', seed: 24, depth: 'mountain' }),
    O.createSnowbank({ x: 1260, y: 618, width: 1100, height: 64, color: '#e3e8ee', back: '#cbd4de', seed: 25, depth: 'mountain' }))
}

function forests(far, mid) {
  const rnd = seeded(31)
  const rows = [
    { y: 590, step: 21, h: [38, 70], colors: ['#2b4a4d', '#2f5150', '#27434a'], tiers: 3 },
    { y: 606, step: 29, h: [55, 102], colors: ['#2c4e45', '#305446', '#284638'], tiers: 4 },
  ]
  rows.forEach((r, ri) => {
    for (let x = -120 + rnd() * 10; x < 1730; x += r.step * (0.6 + rnd() * 0.8)) {
      const height = r.h[0] + rnd() * (r.h[1] - r.h[0])
      far.add(O.createPineTree({ x, y: r.y + rnd() * 10, height, width: height * (0.42 + rnd() * 0.2), color: r.colors[Math.floor(rnd() * 3)], snow: 0.55,
        detail: 0, tiers: r.tiers + (rnd() < 0.4 ? 1 : 0), depth: 'forestFar', shadow: ri ? 1 : 0.8, seed: Math.floor(rnd() * 1e6), shadeAmt: 0.18 }))
    }
  })
  far.add(O.createSnowbank({ x: 800, y: 640, width: 2300, height: 30, color: '#e6ebf0', back: null, humps: 5, seed: 32, depth: 'forestFar' }))
  // the middle wood: big trees massed either side of the stage, a few behind the cottage
  const trees = [
    [70, 690, 300], [150, 676, 250], [235, 698, 320], [330, 668, 205], [545, 652, 175], [600, 660, 150], [700, 650, 170],
    [905, 650, 165], [1190, 672, 230], [1290, 690, 300], [1385, 676, 250], [1480, 698, 330], [1560, 684, 270],
  ]
  const greens = [C.pine, '#2f5541', C.forest, '#335c46']
  trees.forEach(([x, y, height], i) => mid.add(O.createPineTree({ x, y, height, width: height * (0.5 + rnd() * 0.14), color: greens[i % 4], snow: 0.6,
    detail: height > 240 ? 2 : 1, depth: 'forestMid', seed: 200 + i, lean: (rnd() - 0.5) * 4 })))
  mid.add(O.createSnowbank({ x: 800, y: 700, width: 2300, height: 34, color: '#ebeff3', back: '#d6dde6', humps: 6, seed: 33, depth: 'forestMid' }))
}

function structures(L, deco) {
  L.add(O.createCottage({ x: 362, y: 676, name: 'cottage' }),
    O.createFence({ x: 140, y: 700, length: 200, posts: 6, slope: -6, seed: 41, name: 'fence-left' }),
    O.createFence({ x: 985, y: 694, length: 345, posts: 9, slope: 8, seed: 42, name: 'fence-right' }),
    O.createLamp({ x: 316, y: 758, height: 255, name: 'lamp' }))
  deco.add(O.createChristmasTree({ x: 1088, y: 722, height: 330, width: 215, name: 'christmas-tree' }),
    O.createGift({ x: 1036, y: 726, width: 32, height: 24, color: C.burgundy, ribbon: C.gold, seed: 1 }),
    O.createGift({ x: 1132, y: 728, width: 26, height: 30, color: C.cream, ribbon: '#a8323d', seed: 2 }),
    O.createGift({ x: 1158, y: 730, width: 22, height: 16, color: C.forest, ribbon: C.gold, seed: 3 }))
}

function ground(L) {
  L.add(O.createSnowbank({ x: 360, y: 760, width: 1080, height: 62, seed: 51, back: '#dfe5ec' }),
    O.createSnowbank({ x: 1260, y: 770, width: 1060, height: 58, seed: 52, back: '#dfe5ec' }),
    O.createSnowbank({ x: 800, y: 820, width: 1500, height: 46, seed: 53, back: null }),
    O.createRock({ x: 572, y: 772, size: 26, seed: 54 }), O.createRock({ x: 935, y: 790, size: 22, seed: 55 }), O.createRock({ x: 1388, y: 776, size: 30, seed: 56 }),
    O.createBush({ x: 238, y: 752, size: 34, seed: 57 }), O.createBush({ x: 1210, y: 760, size: 30, seed: 58, berries: 2 }),
    O.createTuft({ x: 596, y: 776, seed: 59 }), O.createTuft({ x: 912, y: 793, size: 14, seed: 60 }), O.createTuft({ x: 1410, y: 780, seed: 61 }),
    O.createPath({ points: [[760, 930], [720, 860], [630, 806], [520, 768], [452, 728], [412, 690]], widths: [150, 118, 86, 60, 42, 30], name: 'path' }),
    O.createGlow({ x: 316, y: 760, rx: 120, ry: 22, opacity: 0.55 }), O.createGlow({ x: 545, y: 712, rx: 110, ry: 16, opacity: 0.4 }),
    O.createGlow({ x: 440, y: 708, rx: 70, ry: 12, opacity: 0.35 }), O.createGlow({ x: 1088, y: 734, rx: 140, ry: 20, opacity: 0.35 }))
}

function foreground(L) {
  L.add(O.createBranch({ x: 1500, y: 846, length: 300, rotation: 196, seed: 72, snow: 0.6 }),
    O.createSnowbank({ x: 170, y: 912, width: 760, height: 100, seed: 61 }),
    O.createSnowbank({ x: 1390, y: 915, width: 720, height: 108, seed: 62 }),
    O.createSnowbank({ x: 800, y: 930, width: 900, height: 52, seed: 63, back: null }),
    O.createBush({ x: 108, y: 852, size: 46, seed: 64, berries: 3, depth: 'fore' }),
    O.createRock({ x: 362, y: 872, size: 40, seed: 65, depth: 'fore' }), O.createRock({ x: 1150, y: 884, size: 34, seed: 66, depth: 'fore' }),
    O.createBranch({ x: -40, y: 896, length: 320, rotation: -16, seed: 71, snow: 0.6 }),
    O.createBranch({ x: -30, y: 826, length: 220, rotation: -34, seed: 73, color: C.forest, snow: 0.4 }),
    O.createBranch({ x: 1660, y: 900, length: 280, rotation: 200, seed: 74, color: C.forest, snow: 0.5 }),
    O.createHolly({ x: 236, y: 850, size: 34, rotation: -8, seed: 75 }), O.createHolly({ x: 1448, y: 852, size: 30, rotation: 12, seed: 76 }))
}

export function createDiorama(root, { parallax = true } = {}) {
  root.classList.add('diorama')
  root.append(createDefs())
  const layers = new Map(LAYERS.map(([id, p]) => [id, createPaperLayer({ id, parallax: p })]))
  sky(layers.get('sky'))
  mountains(layers.get('mountains-far'), layers.get('mountains-near'))
  forests(layers.get('forest-far'), layers.get('forest-mid'))
  structures(layers.get('structures'), layers.get('decorations'))
  ground(layers.get('ground'))
  foreground(layers.get('foreground'))
  // the mailbox stays live SVG (its door and flag move); it rides with the foreground
  const box = createPaperLayer({ id: 'mailbox', parallax: 0.62, live: true })
  const mailbox = O.createMailbox({ ...MAILBOX, name: 'mailbox' })
  box.add(mailbox)
  layers.set('mailbox', box)
  const theatre = createTheatre()
  layers.set('theatre', theatre)
  for (const L of layers.values()) root.append(L.el)
  // the curtains are shut from the very first frame, before any layer has been painted
  theatre.build(root.clientWidth || innerWidth, root.clientHeight || innerHeight)

  // size, the slice mapping from the 1600x900 design onto it, and painting the layers at that size
  let W = 1, H = 1, job = 0, timer = 0, painted
  const ready = new Promise((r) => { painted = r })
  const paint = async () => {
    const mine = ++job, dpr = Math.min(devicePixelRatio || 1, 1.5)
    const s = Math.max(W / VIEW.w, H / VIEW.h), ox = (W - VIEW.w * s) / 2, oy = (H - VIEW.h * s) / 2
    const box = [(-BLEED - ox) / s, (-BLEED - oy) / s, (W + 2 * BLEED) / s, (H + 2 * BLEED) / s]
    theatre.build(W, H)
    // the theatre first, so the valance is up before anything behind the closed curtains
    for (const L of new Set([theatre, theatre.drapes, ...layers.values()])) {
      if (mine !== job) return // a newer resize took over
      if (!L.canvas) continue
      const full = !!L.full
      await rasterize(L, full ? [0, 0, W, H] : box, full ? W : W + 2 * BLEED, full ? H : H + 2 * BLEED, dpr)
    }
    painted()
  }
  const ro = new ResizeObserver(([e]) => {
    W = e.contentRect.width; H = e.contentRect.height
    clearTimeout(timer)
    timer = setTimeout(paint, job ? 250 : 0)
  })
  ro.observe(root)
  const toScreen = (x, y, L = layers.get('foreground')) => {
    const s = Math.max(W / VIEW.w, H / VIEW.h)
    return [x * s + (W - VIEW.w * s) / 2 + L.offset[0], y * s + (H - VIEW.h * s) / 2 + L.offset[1]]
  }

  // parallax: layers ease toward the pointer, nearer ones further
  let on = parallax, raf = 0
  const target = [0, 0], cur = [0, 0]
  const tick = () => {
    cur[0] += (target[0] - cur[0]) * 0.07; cur[1] += (target[1] - cur[1]) * 0.07
    for (const L of layers.values()) {
      L.offset = [-cur[0] * L.parallax * SHIFT, -cur[1] * L.parallax * SHIFT * 0.6]
      L.el.style.transform = `translate3d(${L.offset[0].toFixed(2)}px, ${L.offset[1].toFixed(2)}px, 0)`
    }
    raf = Math.abs(target[0] - cur[0]) + Math.abs(target[1] - cur[1]) > 0.0005 ? requestAnimationFrame(tick) : 0
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick) }
  const move = (e) => {
    if (!on || e.pointerType === 'touch') return
    target[0] = (e.clientX / innerWidth) * 2 - 1; target[1] = (e.clientY / innerHeight) * 2 - 1
    kick()
  }
  addEventListener('pointermove', move)

  const last = { door: -1, flag: -1 }
  const api = {
    layers,
    ready, // resolves once every layer has been painted
    open: () => theatre.open(), // draw the curtains back
    // pieces live in each layer's SVG; after moving or recolouring one, call redraw()
    find: (name) => [...layers.values()].map((L) => L.svg.querySelector(`[data-name="${name}"]`)).find(Boolean),
    redraw: () => paint(),
    setParallax(v) { on = v; if (!v) { target[0] = target[1] = 0; kick() } },
    setLayerVisible(id, v) { layers.get(id).el.style.visibility = v ? '' : 'hidden' },
    setDoor(v) {
      if (Math.abs(v - last.door) < 0.002) return
      last.door = v
      mailbox.door.setAttribute('transform', `translate(0 ${mailbox.hinge}) scale(1 ${(1 - 0.86 * v).toFixed(3)}) translate(0 ${-mailbox.hinge})`)
    },
    setFlag(v) {
      if (Math.abs(v - last.flag) < 0.002) return
      last.flag = v
      mailbox.flag.setAttribute('transform', `rotate(${((1 - v) * 90).toFixed(1)} ${mailbox.pivot[0]} ${mailbox.pivot[1]})`)
    },
    // the mail slot, in px from the diorama's top-left
    mailboxSlot: () => toScreen(MAILBOX.x + mailbox.slot[0], MAILBOX.y + mailbox.slot[1]),
    hitMailbox(px, py) {
      const [x0, y0, x1, y1] = mailbox.bounds, a = toScreen(MAILBOX.x + x0, MAILBOX.y + y0), b = toScreen(MAILBOX.x + x1, MAILBOX.y + y1)
      return px >= a[0] && px <= b[0] && py >= a[1] && py <= b[1]
    },
    destroy() {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      job++
      removeEventListener('pointermove', move)
      ro.disconnect()
      root.replaceChildren()
      root.classList.remove('diorama')
    },
  }
  api.setFlag(0)
  return api
}
