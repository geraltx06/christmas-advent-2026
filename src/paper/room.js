// A paper room you can look around. Two kinds of sheet, all seen through one camera:
//   flats   cut-paper pieces standing square to you at a depth D (1 = the back wall, smaller = nearer)
//   planes  the floor, ceiling and side walls: painted flat, then laid into the box in true perspective
// Every sheet is painted once into a canvas; moving the camera only rewrites transforms, so the
// browser just moves finished pixels. Pieces you can pick up (postcards, stamps...) are painted
// separately as sprites, with their shadow left behind on the sheet, so they can lift off it.
import { h, n1, paintSVG, cut, VIEW } from './paper'
import { small, drop } from '../lib/device'

const R = [VIEW.w / 2, VIEW.h / 2] // the design point at the centre of the screen at rest
const MAX_DOLLY = 0.22 // how far the camera may walk in, in units of the back wall's depth
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const TIMES = typeof location !== 'undefined' && /[?&]painttime/.test(location.search) // log how long each sheet takes to paint
const fine = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches

export const ease = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t * t,
  soft: (t) => 1 - (1 - t) ** 4,
}

// the 3x3 projective map from a w x h rectangle onto a quad, as a CSS matrix3d
function homography(w, hh, q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3
  const den = dx1 * dy2 - dx2 * dy1
  const g = (dx3 * dy2 - dx2 * dy3) / den, k = (dx1 * dy3 - dx3 * dy1) / den
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3
  const m = [a / w, d / w, 0, g / w, b / hh, e / hh, 0, k / hh, 0, 0, 1, 0, x0, y0, 0, 1]
  return `matrix3d(${m.map((v) => +v.toFixed(7)).join(',')})`
}

// half: the room's half-width at the side walls (world units); wallNear: depth where the side walls end
export function createRoom(root, { dprCap = 1.5, half = VIEW.w / 2, wallNear = 0 } = {}) {
  const el = document.createElement('div')
  el.className = 'room'
  root.append(el)
  const sheets = [], sprites = new Map(), areas = new Map()
  const measure = h('svg', { width: 0, height: 0, style: 'position:absolute;visibility:hidden;left:-9999px' })

  // ---------- camera ----------
  // x, y: where the camera has walked to (design units at the back wall); z: how far in (dolly);
  // f: lens zoom. ox: lens shift (look aside without walking, design units at the back wall).
  // px, py: the pointer's sway, which turns the view about the back wall.
  const cam = { x: 0, y: 0, z: 0, f: 1, ox: 0, px: 0, py: 0 }
  const want = { px: 0, py: 0 }
  let tween = null, spring = null, W = 1, H = 1, s = 1, raf = 0, paintJob = 0, onFrame = null

  const project = (X, Y, D) => {
    const k = (s * cam.f) / (D - cam.z), kp = (s * cam.f) / (1 - cam.z)
    return [W / 2 + (X - R[0] - cam.x - cam.px) * k + cam.px * kp + s * cam.f * cam.ox, H / 2 + (Y - R[1] - cam.y - cam.py) * k + cam.py * kp]
  }
  // a flat's design point -> its place in the world
  const world = (x, y, D) => [R[0] + (x - R[0]) * D, R[1] + (y - R[1]) * D]
  const toScreen = (x, y, D) => project(...world(x, y, D), D)

  const place = (L) => {
    let t
    if (L.kind === 'flat') {
      const [x, y] = toScreen(L.box[0], L.box[1], L.D), k = (cam.f * L.D) / (L.D - cam.z)
      t = `translate3d(${n1(x)}px,${n1(y)}px,0) scale(${k.toFixed(5)})`
    } else {
      t = homography(L.cw, L.ch, L.corners.map(([X, Y, D]) => project(X, Y, D)))
    }
    if (t !== L.t) { L.el.style.transform = t; L.t = t }
  }
  const frame = (now) => {
    raf = 0
    let moving = false
    if (tween) {
      const k = Math.max(0, Math.min(1, (performance.now() - tween.t0) / tween.ms)), e = tween.ease(k)
      for (const key in tween.to) cam[key] = tween.from[key] + (tween.to[key] - tween.from[key]) * e
      if (k >= 1) { const done = tween.done; tween = null; done() } else moving = true
    } else if (spring) {
      // drag release: glide to a stop
      const dt = Math.min(0.033, (now - spring.t) / 1000)
      spring.t = now
      cam.x += spring.vx * dt; spring.vx *= Math.exp(-dt * 4.5)
      const c = clampX(cam.x)
      if (c !== cam.x) { cam.x = c; spring.vx = 0 }
      if (Math.abs(spring.vx) > 2) moving = true; else spring = null
    }
    const k = reduced ? 1 : 0.075
    cam.px += (want.px - cam.px) * k; cam.py += (want.py - cam.py) * k
    if (Math.abs(want.px - cam.px) + Math.abs(want.py - cam.py) > 0.02) moving = true
    for (const L of sheets) place(L)
    onFrame?.()
    if (moving) raf = requestAnimationFrame(frame)
  }
  const kick = () => { if (!raf && W > 1) raf = requestAnimationFrame(frame) }

  // how far you can walk sideways: never past where the side walls still reach the screen's edge
  // (their near end is at depth WALL_NEAR), and no further than the old back-wall limit
  const roomX = () => Math.max(0, Math.min(VIEW.w / 2 - W / (2 * s * cam.f) * (1 - cam.z) - 10,
    half - (W / 2) * Math.max(0, wallNear - cam.z) / (s * cam.f) - 12))
  const clampX = (x) => Math.max(-roomX(), Math.min(roomX(), x))

  // ---------- sheets ----------
  function sheet(L) {
    L.el = document.createElement('div')
    L.el.className = `room-sheet ${L.kind}`
    L.el.dataset.sheet = L.id
    L.canvas = document.createElement('canvas')
    L.el.append(L.canvas)
    L.live = document.createElement('div')
    L.live.className = 'room-live'
    L.el.append(L.live)
    L.svg = h('svg', { 'aria-hidden': 'true' })
    L.add = (...kids) => { L.svg.append(...kids.flat()); return L }
    sheets.push(L)
    el.append(L.el)
    return L
  }
  // a flat at depth D; box = [x0, y0, x1, y1], the part of the design it covers (shadows included)
  const flat = (id, D, box, { q = 1 } = {}) => sheet({ kind: 'flat', id, D, box, q })
  // a plane: its texture is w x hh units, laid on the world quad corners (TL, TR, BR, BL as [X, Y, D])
  const plane = (id, w, hh, corners, { q = 1 } = {}) => sheet({ kind: 'plane', id, w, hh, corners, q, box: [0, 0, w, hh] })

  // a piece that lifts: painted on its own, its shadow left on the sheet. depth = its cut() shadow.
  // One that starts hidden carries its shadow with it instead, so an empty place shows no shadow.
  function sprite(L, id, g, { shadow, area, label, pad = 14, hover = 'lift', role = 'button', hidden = false } = {}) {
    const wrap = h('g', { 'data-sprite': id, filter: cut(shadow) }, g)
    L.add(wrap)
    const sp = { id, L, g: wrap, shadow, area, label, pad: hidden ? pad + shadow.blur * 2 + shadow.dist * 1.3 : pad, hover, role, hidden, own: hidden }
    sprites.set(id, sp)
    return sp
  }
  // a part of the room you can point at: rect in the sheet's design units
  // several rects may share one id (a department spread over two sheets)
  function area(L, id, rect, opts = {}) {
    const a = { id, L, rect, ...opts }
    areas.set(`${id}@${L.id}`, a)
    return a
  }
  const areaEls = (id) => [...areas.values()].filter((a) => a.id === id && a.el).map((a) => a.el)

  // ---------- painting ----------
  let ready, painted
  const fresh = () => { ready = new Promise((r) => { painted = r }) }
  fresh()
  let laidOut = false
  const restF = () => (W / H > 1.2 ? 0.93 : 1)
  const layout = () => {
    s = Math.max(W / VIEW.w, H / VIEW.h)
    el.style.setProperty('--s', s.toFixed(4))
    if (!laidOut) { laidOut = true; cam.f = restF() }
    for (const L of sheets) {
      if (L.kind === 'flat') { L.cw = (L.box[2] - L.box[0]) * s; L.ch = (L.box[3] - L.box[1]) * s } else { L.cw = L.w * s; L.ch = L.hh * s }
      L.el.style.width = `${n1(L.cw)}px`; L.el.style.height = `${n1(L.ch)}px`
      L.t = null
    }
    for (const sp of sprites.values()) {
      const L = sp.L, b = sp.b
      Object.assign(sp.el.style, { left: `${n1((b[0] - L.box[0]) * s)}px`, top: `${n1((b[1] - L.box[1]) * s)}px`, width: `${n1(b[2] * s)}px`, height: `${n1(b[3] * s)}px` })
    }
    for (const a of areas.values()) {
      const L = a.L, [x0, y0, x1, y1] = a.rect
      Object.assign(a.el.style, { left: `${n1((x0 - L.box[0]) * s)}px`, top: `${n1((y0 - L.box[1]) * s)}px`, width: `${n1((x1 - x0) * s)}px`, height: `${n1((y1 - y0) * s)}px` })
    }
    cam.x = clampX(cam.x)
  }
  // sprites: their bounding boxes, a button each, and one atlas painting all of them at once
  let built = false
  const build = () => {
    if (built) return
    built = true
    document.body.append(measure)
    for (const sp of sprites.values()) {
      const L = sp.L
      if (L.kind !== 'flat') throw new Error('sprites live on flats')
      measure.replaceChildren(sp.g.cloneNode(true))
      const bb = measure.firstChild.getBBox(), p = sp.pad
      sp.b = [bb.x - p, bb.y - p, bb.width + 2 * p, bb.height + 2 * p]
      const b = document.createElement(sp.role === 'img' ? 'div' : 'button')
      b.className = `room-sprite hover-${sp.hover}`
      b.dataset.sprite = sp.id
      if (sp.area) b.dataset.area = sp.area
      if (sp.label) b.setAttribute('aria-label', sp.label); else b.setAttribute('aria-hidden', 'true')
      if (sp.role === 'img' || !sp.label) b.tabIndex = -1
      const c = document.createElement('canvas')
      b.append(c)
      b.hidden = sp.hidden
      sp.el = b; sp.canvas = c
      L.el.insertBefore(b, L.live)
    }
    for (const a of areas.values()) {
      const b = document.createElement('button')
      b.className = 'room-area'
      b.dataset.area = a.id
      b.setAttribute('aria-label', a.label || a.id)
      a.el = b
      a.L.el.insertBefore(b, a.L.el.querySelector('.room-sprite') || a.L.live)
    }
    measure.remove()
  }

  const paint = async () => {
    const tb = performance.now()
    build()
    if (TIMES) console.log(`[paint] build ${Math.round(performance.now() - tb)}ms`)
    const mine = ++paintJob, dpr = Math.min(devicePixelRatio || 1, dprCap)
    layout()
    kick()
    for (const L of sheets) {
      if (mine !== paintJob) return
      const box = L.kind === 'flat' ? [L.box[0], L.box[1], L.box[2] - L.box[0], L.box[3] - L.box[1]] : [0, 0, L.w, L.hh]
      // sprites leave only their shadow behind on the sheet
      const t0 = performance.now()
      const c = await paintSVG(L.svg, box, L.cw, L.ch, dpr * L.q, (svg) => {
        for (const g of svg.querySelectorAll('[data-sprite]')) {
          const sp = sprites.get(g.dataset.sprite)
          if (sp.own) g.remove(); else g.setAttribute('filter', cut({ ...sp.shadow, part: 'cast' }))
        }
      })
      if (mine !== paintJob) return
      if (TIMES) console.log(`[paint] ${L.id} ${Math.round(performance.now() - t0)}ms ${((c.width * c.height) / 1e6).toFixed(2)}Mpx`)
      L.canvas.width = c.width; L.canvas.height = c.height
      L.canvas.getContext('2d').drawImage(c, 0, 0)
      drop(c)
    }
    const t1 = performance.now()
    await paintSprites(mine, dpr)
    if (TIMES) console.log(`[paint] sprites ${Math.round(performance.now() - t1)}ms`)
    if (mine === paintJob) painted()
  }
  const spriteRes = (dpr) => (small ? dpr : Math.min(2.2, dpr * 1.5))
  // every sprite in one atlas, each in its own cell, so one image decode paints them all
  const paintSprites = async (mine, dpr) => {
    const list = [...sprites.values()]
    if (!list.length) return
    const q = spriteRes(dpr) / dpr // a little extra resolution: they lift and get looked at closely
    const scale = s * dpr * q, maxW = Math.floor(4000 / scale)
    let x = 0, y = 0, row = 0
    const atlas = h('svg', {})
    for (const sp of list) {
      const [, , w, hh] = sp.b
      if (x + w > maxW) { x = 0; y += row + 2; row = 0 }
      sp.cell = [x, y]
      const g = sp.g.cloneNode(true)
      g.setAttribute('filter', cut({ ...sp.shadow, part: sp.own ? 'all' : 'body' }))
      atlas.append(h('g', { transform: `translate(${n1(x - sp.b[0])} ${n1(y - sp.b[1])})` }, g))
      x += w + 2; row = Math.max(row, hh)
    }
    const AW = maxW, AH = y + row
    const img = await paintSVG(atlas, [0, 0, AW, AH], AW * s * q, AH * s * q, dpr)
    if (mine !== paintJob) return
    for (const sp of list) {
      const [cx, cy] = sp.cell, [, , w, hh] = sp.b
      const c = sp.canvas
      c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(hh * scale))
      c.getContext('2d').drawImage(img, cx * scale, cy * scale, w * scale, hh * scale, 0, 0, c.width, c.height)
      sp.onPaint?.(c, scale)
    }
    drop(img)
  }

  // one sprite again, after its artwork changed. Resolves to a function that puts the new picture up,
  // so the swap can wait for its cue.
  const repaintSprite = async (id) => {
    const sp = sprites.get(id)
    if (!sp?.canvas || W === 1) return () => {} // not painted yet: the first paint will show it
    const job = paintJob, dpr = Math.min(devicePixelRatio || 1, dprCap), k = (s * spriteRes(dpr)) / dpr
    const g = sp.g.cloneNode(true), [, , w, hh] = sp.b
    g.setAttribute('filter', cut({ ...sp.shadow, part: sp.own ? 'all' : 'body' }))
    const img = await paintSVG(h('svg', {}, g), sp.b, w * k, hh * k, dpr)
    return () => {
      if (job !== paintJob) return // the whole room was repainted meanwhile, this sprite included
      sp.canvas.width = img.width; sp.canvas.height = img.height
      sp.canvas.getContext('2d').drawImage(img, 0, 0)
    }
  }

  const ro = new ResizeObserver(([e]) => {
    const w = e.contentRect.width, hh = e.contentRect.height
    if (w < 2 || hh < 2 || (w === W && hh === H)) return
    const first = W === 1
    W = w; H = hh
    clearTimeout(ro.t)
    if (first) paint(); else { layout(); kick(); ro.t = setTimeout(paint, 250) }
  })

  // ---------- pointing ----------
  let hot = null, drag = null, swallow = false, onSprite = null, onArea = null, onHot = null, enabled = false
  const setHot = (id) => {
    if (id === hot) return
    if (hot) areaEls(hot).forEach((e) => e.classList.remove('hot'))
    hot = id
    if (hot) areaEls(hot).forEach((e) => e.classList.add('hot'))
    el.dataset.hot = hot || ''
    onHot?.(hot)
  }
  const over = (e) => {
    if (drag?.moved) return
    setHot(e.target.closest?.('[data-area]')?.dataset.area || null)
  }
  const move = (e) => {
    if (fine && enabled && e.pointerType === 'mouse') {
      want.px = ((e.clientX / innerWidth) * 2 - 1) * 16
      want.py = ((e.clientY / innerHeight) * 2 - 1) * 9
      kick()
    }
    if (!drag || e.pointerId !== drag.id) return
    const dx = e.clientX - drag.x
    if (!drag.moved && Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) > 8) { drag.moved = true; setHot(null); el.classList.add('panning') }
    if (drag.moved && !tween) {
      const now = performance.now(), dt = Math.max(8, now - drag.t) / 1000
      const d = -dx / (s * cam.f) * (1 - cam.z)
      cam.x = clampX(cam.x + d)
      drag.v = drag.v * 0.4 + (d / dt) * 0.6
      drag.t = now
      kick()
    }
    drag.x = e.clientX
  }
  const down = (e) => {
    if (!enabled || e.button > 0) return
    e.stopPropagation() // the card's own drag handler lives on the stage behind
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, t: performance.now(), v: 0, moved: false }
    spring = null
  }
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return
    if (drag.moved) {
      swallow = true
      setTimeout(() => { swallow = false }, 0)
      if (performance.now() - drag.t < 80 && roomX() > 0) { spring = { vx: drag.v, t: performance.now() }; kick() }
    }
    el.classList.remove('panning')
    drag = null
  }
  const click = (e) => {
    if (swallow || !enabled) { e.stopPropagation(); e.preventDefault(); return }
    const sp = e.target.closest('[data-sprite]'), ar = e.target.closest('[data-area]')
    if (sp && sprites.get(sp.dataset.sprite)?.role !== 'img') onSprite?.(sp.dataset.sprite, e)
    else if (ar) onArea?.(ar.dataset.area, e)
  }
  const wheel = (e) => {
    if (!enabled || tween || roomX() <= 0) return
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    cam.x = clampX(cam.x + d / (s * cam.f) * 0.8)
    kick()
  }
  el.addEventListener('pointerover', over)
  el.addEventListener('pointerleave', () => setHot(null))
  el.addEventListener('pointerdown', down)
  el.addEventListener('click', click, true)
  el.addEventListener('wheel', wheel, { passive: true })
  addEventListener('pointermove', move)
  addEventListener('pointerup', up)
  addEventListener('pointercancel', up)

  const api = {
    el, sheets, sprites, areas, cam, R,
    get ready() { return ready },
    get scale() { return s },
    restF,
    get size() { return [W, H] },
    flat, plane, sprite, area,
    toScreen, project, world,
    start() { ro.observe(root) },
    set onSprite(fn) { onSprite = fn },
    set onArea(fn) { onArea = fn },
    set onHot(fn) { onHot = fn },
    set onFrame(fn) { onFrame = fn },
    get hot() { return hot },
    setEnabled(v) { enabled = v; el.classList.toggle('enabled', v); if (!v) setHot(null) },
    // move the camera: { x, y, z, f } (any subset) over ms; resolves when it arrives
    moveTo(to, ms = 900, curve = ease.inOut) {
      spring = null
      if (to.z != null) to.z = Math.min(MAX_DOLLY, to.z)
      return new Promise((done) => {
        if (reduced || ms <= 0) { Object.assign(cam, to); tween = null; kick(); return done() }
        const prev = tween
        tween = { from: { ...cam }, to, ms, ease: curve, t0: performance.now(), done }
        prev?.done()
        kick()
      })
    },
    // the camera that frames design point (x, y) on a flat at depth D, magnified by mag.
    // stand: where to stand (camera x) instead of straight in front of it; the lens shifts to keep
    // the point centred, so you can look at something past whatever stands in front of it.
    frame(x, y, D, mag = 1, stand = null) {
      const z = Math.min(MAX_DOLLY, D * (1 - 1 / Math.max(1, Math.min(mag, 1.35))))
      const f = Math.max(1, mag * (D - z) / D)
      const [X, Y] = world(x, y, D)
      const cx = stand ?? X - R[0]
      return { x: cx, y: Y - R[1], z, f, ox: (cx - (X - R[0])) / (D - z) }
    },
    clampX,
    // screen rect of a sprite or area, for flights and focus rings
    rectOf(id) {
      const sp = sprites.get(id) || [...areas.values()].find((a) => a.id === id && a.L.kind === 'flat')
      const b = sp.b ? [sp.b[0], sp.b[1], sp.b[0] + sp.b[2], sp.b[1] + sp.b[3]] : sp.rect
      const [x0, y0] = toScreen(b[0], b[1], sp.L.D), [x1, y1] = toScreen(b[2], b[3], sp.L.D)
      return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 }
    },
    repaint: () => paint(),
    repaintSprite,
    destroy() {
      cancelAnimationFrame(raf); paintJob++; ro.disconnect()
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up)
      el.remove()
    },
  }
  return api
}
