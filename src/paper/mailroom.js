// The post office on Christmas Eve: a little panelled room behind the theatre curtains, seen through
// the room camera (room.js). Four departments you can point at:
//   gallery   the postcard stand, a card for each of the twelve days
//   registry  the Royal Stamp Registry, every stamp in the book behind glass
//   dispatch  the desk, where cards are written
//   incoming  the pigeonholes, the noticeboard, the post box
// createMailroom(root) returns the API the app drives (see the bottom of the file).
import { h, C, cut, n1, seeded, shade, vary } from './paper'
import * as O from './objects'
import * as M from './mailroom-objects'
import { createRoom, ease } from './room'
import { stampSVGs, motifs, smallImage, OUTLINE } from './art'
import { SLOTS } from '../album/stamps'
import './room.css'
import { DAYS } from '../lib/days'

const { T } = M
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const pct = (v, a, b) => `${(((v - a) / (b - a)) * 100).toFixed(3)}%`

// depth of each department's sheet, and where things stand
const FLOOR = (D) => 450 + 170 / D // the floor line under a flat at depth D
const LANTERNS = [688, 912] // hanging in front of the window's arch, clear of the signs from every department
export const AREAS = {
  gallery: { label: 'Postcard Gallery', at: [285, 470], D: 0.72, size: [270, 420] },
  registry: { label: 'Royal Stamp Registry', at: [505, 390], D: 0.96, size: [300, 480], stand: 0 },
  dispatch: { label: 'Dispatch Desk', at: [800, 640], D: 0.42, size: [680, 300] },
  incoming: { label: 'Incoming Mail', at: [1120, 410], D: 0.96, size: [360, 470], stand: 150 },
}

export function createMailroom(root, { onAction } = {}) {
  const room = createRoom(root, { half: 470, wallNear: 0.3 }) // side walls at world x 330 / 1270, out to depth 0.3
  const el = room.el
  el.classList.add('mailroom')
  const live = []
  const addLive = (L, cls, x, y, w, hh, extra = {}) => {
    const d = document.createElement('div')
    d.className = cls
    const [x0, y0, x1, y1] = L.kind === 'flat' ? L.box : [0, 0, L.w, L.hh]
    Object.assign(d.style, { left: pct(x, x0, x1), top: pct(y, y0, y1), width: pct(x0 + w, x0, x1), height: pct(y0 + hh, y0, y1) }, extra)
    L.live.append(d)
    live.push(d)
    return d
  }

  // ---------- the window view: a snowy evening village ----------
  const out = room.flat('outside', 1.8, [360, 110, 1240, 640])
  {
    const rnd = seeded(5)
    out.add(h('rect', { x: 300, y: 60, width: 1000, height: 640, fill: '#1a2d48' }),
      O.createSkySheet({ from: 'bottom', edge: 400, color: '#22395a', amp: 10, seed: 6 }),
      O.createSkySheet({ from: 'top', edge: 250, color: C.navy, amp: 12, seed: 7 }),
      O.createCloud({ x: 700, y: 300, width: 160, seed: 8, color: '#2d496c' }), O.createCloud({ x: 980, y: 340, width: 140, seed: 9, color: '#284263' }),
      O.createMoon({ x: 905, y: 268, r: 26, name: 'moon-out' }))
    for (let i = 0; i < 26; i++) {
      const x = 470 + rnd() * 660, y = 150 + rnd() * rnd() * 260
      if (Math.hypot(x - 905, y - 268) < 50) continue
      out.add(O.createStar({ x, y, size: 2.5 + rnd() * 3.5, faceted: rnd() < 0.3, seed: i + 30 }))
    }
    for (let i = 0; i < 7; i++) out.add(O.createMountain({ x: 400 + i * 135 + rnd() * 40, y: 436, width: 170 + rnd() * 70, height: 60 + rnd() * 40, color: i % 2 ? '#55748B' : '#6f8ba1', snow: '#e3e9ee', shadeAmt: 0.16, depth: 'far', seed: 200 + i }))
    out.add(O.createSnowbank({ x: 800, y: 448, width: 1200, height: 18, color: '#e3e8ee', back: null, seed: 210, depth: 'mountain' }))
    for (let x = 400; x < 1220; x += 14 + rnd() * 16) {
      const hh = 20 + rnd() * 26
      out.add(O.createPineTree({ x, y: 458 + rnd() * 5, height: hh, width: hh * 0.5, color: ['#2b4a4d', '#2f5150', '#27434a'][Math.floor(rnd() * 3)], snow: 0.55, detail: 0, depth: 'forestFar', seed: Math.floor(rnd() * 1e5) }))
    }
    out.add(O.createSnowbank({ x: 800, y: 468, width: 1200, height: 20, color: '#e6ebf0', back: null, seed: 211, depth: 'forestFar' }))
    // a lane of cottages with their lights on, a church, a lamp
    for (const [x, hh] of [[600, 66], [744, 84], [858, 60], [1010, 74], [1150, 66]]) out.add(O.createPineTree({ x, y: 504, height: hh, width: hh * 0.55, color: C.pine, snow: 0.6, detail: 1, depth: 'forestMid', seed: x }))
    for (const [x, y, sc, seed] of [[640, 512, 0.24, 3], [770, 506, 0.21, 7], [900, 514, 0.25, 9], [1040, 508, 0.22, 12]]) out.add(O.createCottage({ x, y, scale: sc, seed }))
    out.add(O.createLamp({ x: 868, y: 524, height: 70, seed: 4 }))
    out.add(O.createSnowbank({ x: 800, y: 520, width: 1200, height: 26, seed: 212, back: '#dfe5ec' }), O.createSnowbank({ x: 800, y: 560, width: 1200, height: 40, seed: 213, back: null }))
    // falling snow: two drifting sheets of flakes (pure compositor work)
    for (const k of ['near', 'far']) addLive(out, `snow snow-${k}`, 560, 110, 480, 520)
  }

  // ---------- back wall, window, sill ----------
  const wall = room.flat('wall', 1, [318, 138, 1282, 632])
  const wg = M.createWindowGarland({ seed: 14 }), sill = M.createSillThings({ seed: 15 })
  wall.add(M.createBackWall({}), wg.g, sill.g,
    M.glow(800, 380, 380, 0.16, 'glow-window'), M.glow(505, 600, 260, 0.18), M.glow(1110, 600, 260, 0.16))
  addLive(wall, 'flame', sill.flame[0] - 30, sill.flame[1] - 30, 60, 60)
  wg.lights.forEach(([x, y], i) => i % 2 === 0 && addLive(wall, `twinkle t${i % 5}`, x - 9, y - 9, 18, 18))

  // ---------- floor, ceiling, side walls ----------
  const deep = 1120 // (1 - 0.3) * 1600: the room's depth in the same units as its width
  const floor = room.plane('floor', 956, deep, [[322, 620, 1], [1278, 620, 1], [1278, 620, 0.3], [322, 620, 0.3]], { q: 1.15 })
  floor.add(M.createFloor({ len: 956, deep, rug: [238, 350, 718, 860],
    pools: [[478, 40, 230, 0.22, 'glow-window', 90], [183, 330, 160, 0.3, null, 120], [798, 330, 160, 0.28, null, 120], [478, 700, 260, 0.2, null, 200]] }))
  const ceil = room.plane('ceiling', 956, deep, [[322, 150, 1], [1278, 150, 1], [1278, 150, 0.3], [322, 150, 0.3]], { q: 0.7 })
  ceil.add(M.createCeiling({ len: 956, deep, beams: [158, 478, 798] }))
  const lw = room.plane('wall-left', deep, 470, [[330, 150, 0.3], [330, 150, 1], [330, 620, 1], [330, 620, 0.3]], { q: 0.9 })
  lw.add(M.createSideWall({ len: deep, seed: 22, things: [
    M.frame(770, 84, 84, 110, M.scenes.portrait()), M.frame(900, 104, 96, 74, M.scenes.snowyHill()), M.sconce(1050, 150, 1.4),
    M.glow(1074, 104, 120, 0.5), h('rect', { x: 0, y: 0, width: 700, height: 470, fill: C.ink, opacity: 0.25 }),
  ] }))
  const rw = room.plane('wall-right', deep, 470, [[1270, 150, 1], [1270, 150, 0.3], [1270, 620, 0.3], [1270, 620, 1]], { q: 0.9 })
  rw.add(M.createSideWall({ len: deep, seed: 23, things: [
    M.createDoor({ x: 56, y: 180, w: 150, hh: 290 }), M.sconce(262, 150, 1.4), M.glow(286, 104, 120, 0.5),
    M.frame(340, 90, 86, 104, M.scenes.pillarBox()), h('rect', { x: 500, y: 0, width: 620, height: 470, fill: C.ink, opacity: 0.25 }),
  ] }))
  const door = room.area(rw, 'door', [40, 166, 222, 470], { label: 'Go back outside' })
  addLive(rw, 'area-glow', 0, 120, 260, 360).dataset.for = 'door'

  // ---------- registry and pigeonholes against the back wall ----------
  const cab = room.flat('cabinets', 0.96, [334, 128, 1290, 640])
  const fl = FLOOR(0.96)
  const reg = M.createRegistry({ x0: 365, x1: 645, top: 150, floor: fl, caseBottom: fl - 110 })
  const pig = M.createPigeonholes({ x0: 965, x1: 1250, top: 168, floor: fl })
  cab.add(reg.g, M.createOpenDrawer(reg.drawer), pig.g, M.notes(pig.noticeboard, seeded(72)))
  {
    const rnd = seeded(73)
    const kinds = [0, -1, 1, 2, -1, 3, 0, -1, 2, 1, -1, 0]
    pig.cells.forEach((c, i) => kinds[i] >= 0 && cab.add(M.holeClutter(c, kinds[i], rnd)))
    // parcels and a bundle on the ledge
    cab.add(h('g', { filter: cut(T.mid) }, h('g', { transform: `translate(1000 ${pig.ledge})` }, M.parcel({ w: 40, hh: 26, rnd })),
      h('g', { transform: `translate(1042 ${pig.ledge})` }, M.parcel({ w: 28, hh: 18, color: '#c79a66', ribbon: M.BERRY, rnd, label: false })),
      h('g', { transform: `translate(1200 ${pig.ledge})` }, M.letterStack({ rnd }))))
    // the bell's bracket
    cab.add(h('path', { d: `M1250 200C1268 200 1274 192 1272 182M1272 182c-2 -6 -10 -4 -8 2`, fill: 'none', stroke: '#2a2018', 'stroke-width': 2.6 }))
  }
  cab.add(M.glow(505, 390, 200, 0.22), M.glow(1108, 330, 190, 0.18))
  addLive(cab, 'glass', reg.case[0], reg.case[1], reg.case[2] - reg.case[0], reg.case[3] - reg.case[1])
  room.area(cab, 'registry', [358, 140, 652, fl], { label: AREAS.registry.label })
  room.area(cab, 'incoming', [958, 160, 1262, fl], { label: AREAS.incoming.label })
  addLive(cab, 'area-glow', 330, 120, 350, 520).dataset.for = 'registry'
  addLive(cab, 'area-glow', 930, 130, 370, 520).dataset.for = 'incoming'
  room.sprite(cab, 'bell', h('g', { transform: 'translate(1272 214)' }, M.bell(1)), { shadow: T.mid, area: 'incoming', label: 'Ring the bell', hover: 'ring', pad: 10 })

  // stamps behind the glass: one sprite each, the book's own designs
  const stampSprites = SLOTS.map((s, i) => {
    const [x, y, w, hh] = reg.slots[i]
    const holder = h('g', { transform: `translate(${n1(x)} ${n1(y)})` })
    const sp = room.sprite(cab, `stamp:${s.id}`, holder, { shadow: T.small, area: 'registry', label: s.got ? `${s.name} stamp` : 'An empty stamp frame', pad: 6 })
    sp.slot = s; sp.box = [w, hh]
    return sp
  })

  // mail in the pigeonholes: one envelope per hole, shown when there is post for that day
  const mailSprites = pig.cells.map(([x, y, w, hh], i) => {
    const rnd = seeded(300 + i)
    const g = h('g', { transform: `translate(${n1(x + w * 0.5)} ${n1(y + hh * 0.62)}) rotate(${n1((rnd() - 0.5) * 10)})` },
      M.envelope({ w: w * 0.86, hh: hh * 0.5, rnd, color: '#f7ecd4' }))
    const sp = room.sprite(cab, `mail:${i + 1}`, g, { shadow: T.mid, area: 'incoming', label: `Post in hole ${i + 1}`, pad: 8, hidden: true })
    sp.hole = i + 1
    return sp
  })

  // ---------- postcard stand ----------
  const gal = room.flat('gallery', 0.72, [140, 250, 440, 700])
  const stand = M.createPostcardStand({ x0: 160, x1: 412, top: 290, floor: FLOOR(0.72) })
  gal.add(stand.g, M.glow(286, 470, 200, 0.2))
  room.area(gal, 'gallery', [158, 278, 414, FLOOR(0.72)], { label: AREAS.gallery.label })
  addLive(gal, 'area-glow', 130, 270, 310, 430).dataset.for = 'gallery'
  const cardSprites = stand.slots.map((s, i) => {
    const rnd = seeded(400 + i), day = DAYS[i]
    const g = h('g', { transform: `translate(${n1(s.x + (rnd() - 0.5) * 4)} ${n1(s.y)}) rotate(${n1((rnd() - 0.5) * 7)})` })
    const sp = room.sprite(gal, `card:${day.n}`, g, { shadow: T.mid, area: 'gallery', label: `Day ${day.n} postcard: ${day.line}`, pad: 10 })
    sp.day = day
    return sp
  })
  gal.add(stand.ledgeG)
  // a few envelopes tucked between the cards
  {
    const rnd = seeded(91), env = h('g', { filter: cut(T.small) })
    for (const [r, c] of [[0, 1], [2, 0], [3, 2]]) {
      const s = stand.slots[r * 3 + c]
      env.append(h('g', { transform: `translate(${n1(s.x + stand.sw * 0.5)} ${n1(s.y - 16)}) rotate(${n1(-80 + rnd() * 10)})` }, M.letterFace({ w: 40, hh: 14, rnd })))
    }
    gal.add(env)
    // little labels on the ledge lips
    stand.ledges.forEach((y, r) => gal.add(h('g', { filter: cut(T.thin) }, h('rect', { x: 268, y: n1(y + 1), width: 36, height: 9, fill: M.PAPER }),
      M.text(286, y + 8, `Days ${r * 3 + 1}–${r * 3 + 3}`, { size: 5.6, fill: M.WOOD.deep, italic: true }))))
  }

  // ---------- post box ----------
  const pb = room.flat('postbox', 0.62, [1110, 470, 1270, 736])
  const box = M.createPostBox({ x: 1188, floor: FLOOR(0.62), hh: 214, r: 42 })
  const postbox = room.sprite(pb, 'postbox', box.g, { shadow: T.big, area: 'incoming', label: 'The post box', hover: 'nudge', pad: 16 })
  pb.add(M.glow(1188, 600, 120, 0.12))

  // ---------- browsing counter ----------
  const cnt = room.flat('counter', 0.56, [136, 560, 488, 772])
  cnt.add(M.createBrowsingCounter({ x0: 150, x1: 470, topY: 662, floor: FLOOR(0.56) }), M.counterThings({ x0: 150, x1: 470, topY: 662, tones: [DAYS[2].tone, DAYS[6].tone] }))
  room.area(cnt, 'gallery', [150, 640, 470, FLOOR(0.56)], { label: AREAS.gallery.label })

  // ---------- garland, lanterns and the dispatch sign hanging over the room ----------
  const hang = room.flat('hanging', 0.55, [-90, 36, 1690, 330])
  const hangLights = []
  {
    const rnd = seeded(121), tops = [[-80, 92], [280, 100], [800, 96], [1320, 100], [1680, 92]]
    const ga = M.garland(M.swag(tops, 62, 10), rnd, { width: 26, bulbs: 0.5, berries: 0.25 })
    hang.add(ga.g)
    hangLights.push(...ga.lights)
    for (const [x, y] of tops.slice(1, -1)) hang.add(M.bow(x, y - 4, 18))
    for (const x of LANTERNS) hang.add(h('g', { filter: cut(T.big), transform: `translate(${x} 196)` }, M.hangingLantern(170)), M.glow(x, 190, 150, 0.55))
  }
  const dispatchSign = room.sprite(hang, 'sign:dispatch', h('g', { transform: 'translate(800 150)' }, M.hangingSign(150, 'Dispatch', { color: M.POSTRED, len: 120 })),
    { shadow: T.big, area: 'dispatch', hover: 'swing', role: 'img', pad: 10 })
  for (const x of LANTERNS) addLive(hang, 'lantern-glow', x - 70, 122, 140, 140)
  hangLights.forEach(([x, y], i) => i % 3 === 0 && addLive(hang, `twinkle t${i % 5}`, x - 11, y - 11, 22, 22))

  // ---------- parcels and a mail sack ----------
  const par = room.flat('parcels', 0.54, [1200, 560, 1400, 780])
  {
    const rnd = seeded(131), y = FLOOR(0.54)
    par.add(h('g', { filter: cut(T.big) },
      h('g', { transform: `translate(1262 ${y})` }, M.parcel({ w: 70, hh: 44, top: 12, rnd })),
      h('g', { transform: `translate(1256 ${y - 56})` }, M.parcel({ w: 50, hh: 34, top: 10, color: '#c79a66', ribbon: M.BERRY, rnd })),
      h('g', { transform: `translate(1268 ${y - 100})` }, M.parcel({ w: 34, hh: 24, top: 8, color: '#a97c4c', rnd, label: false })),
      h('g', { transform: `translate(1345 ${y})` }, M.mailSack({ rnd }))))
  }
  room.area(par, 'incoming', [1210, 620, 1390, FLOOR(0.54)], { label: AREAS.incoming.label })

  // ---------- the tree in the corner ----------
  const tr = room.flat('tree', 0.5, [1290, 330, 1600, 800])
  {
    const y = FLOOR(0.5) - 18
    tr.add(O.createChristmasTree({ x: 1450, y, height: 380, width: 230, seed: 12, depth: 'deco' }),
      h('g', { filter: cut(T.big) }, h('path', { d: `M1418 ${y - 4}L1482 ${y - 4}L1476 ${y + 20}L1424 ${y + 20}Z`, fill: '#8a2430' }),
        h('rect', { x: 1414, y: y - 8, width: 72, height: 7, fill: M.BRASS })),
      O.createGift({ x: 1376, y: y + 20, width: 40, height: 30, color: M.BERRY, ribbon: M.BRASS, seed: 1, depth: 'deco' }),
      O.createGift({ x: 1520, y: y + 20, width: 34, height: 40, color: '#efe2c4', ribbon: '#a8323d', seed: 2, depth: 'deco' }),
      O.createGift({ x: 1412, y: y + 22, width: 26, height: 18, color: C.forest, ribbon: M.BRASS, seed: 3, depth: 'deco' }))
    const rnd = seeded(141)
    for (let i = 0; i < 10; i++) {
      const t = 0.15 + rnd() * 0.75, hy = y - 380 * (1 - t) - 20, hw = 115 * t * 0.85
      addLive(tr, `twinkle t${i % 5}`, 1450 + (rnd() * 2 - 1) * hw - 12, hy - 12, 24, 24)
    }
  }

  // ---------- the dispatch desk ----------
  const desk = room.flat('desk', 0.42, [436, 420, 1166, 905])
  const deskTop = 652
  const dk = M.createDesk({ x0: 470, x1: 1130, topY: deskTop, floor: FLOOR(0.42) })
  room.area(desk, 'dispatch', [470, 600, 1130, FLOOR(0.42)], { label: AREAS.dispatch.label })
  addLive(desk, 'area-glow', 470, 520, 660, 340).dataset.for = 'dispatch'
  {
    const rnd = seeded(151), y = deskTop - 6
    desk.add(dk.g, M.glow(690, 600, 230, 0.5), M.glow(700, 644, 150, 0.5, 'glow-warm', 20))
    const put = (x, yy, g, sh = T.mid) => desk.add(h('g', { filter: cut(sh), transform: `translate(${n1(x)} ${n1(yy)})` }, g))
    put(616, y, M.dateStamp()); put(626, y + 5, M.inkPad(), T.small)
    put(692, y + 2, M.lamp(0, 0), T.big)
    put(790, y, M.letterTray({ rnd }))
    put(874, y, M.letterStack({ rnd })); put(880, y - 31, M.waxSeal(), T.small)
    put(1005, y + 1, M.inkAndQuill())
    put(1050, y, M.mug())
    put(1100, y, M.parcel({ w: 34, hh: 26, top: 8, rnd, ribbon: M.BERRY }))
    put(1088, y - 30, M.parcel({ w: 24, hh: 16, top: 6, rnd, color: '#c79a66', label: false }), T.small)
    // a few loose stamps near the card
    const ls = h('g', { filter: cut(T.thin) })
    ;[['#b3262d', 912, y + 3, -12], ['#2f5d8a', 924, y + 6, 8], ['#2f5d3c', 960, y + 4, 20]].forEach(([c, x, yy, r]) => ls.append(h('g', { transform: `translate(${x} ${yy}) rotate(${r}) scale(1 0.45)` }, M.miniStamp(12, 15, c, { rnd }))))
    desk.add(ls)
  }
  room.sprite(desk, 'album', h('g', { transform: `translate(545 ${deskTop - 4})` }, M.openAlbum({ w: 118, hh: 26 })), { shadow: T.mid, area: 'dispatch', label: 'Open your stamp book', pad: 10 })
  const blank = room.sprite(desk, 'desk-card', h('g', { transform: `translate(944 ${deskTop - 2})` },
    h('path', { d: 'M-40 0L-30 -16L40 -16L46 0Z', fill: M.PAPER }), h('path', { d: 'M-40 0L-30 -16L40 -16L46 0Z', fill: 'url(#paper-grain)', opacity: 0.5 }),
    h('rect', { x: 22, y: -14, width: 12, height: 9, fill: '#b3262d', transform: 'skewX(-20)' }),
    h('path', { d: 'M-24 -6L10 -6M-26 -2L4 -2', stroke: '#6a5a3a', 'stroke-width': 0.8, opacity: 0.5 })),
  { shadow: T.small, area: 'dispatch', label: 'Write a postcard', pad: 12 })
  addLive(desk, 'steam', 1030, 560, 40, 70)

  // ---------- art that has to be fetched or rendered first ----------
  const art = (async () => {
    const svgs = await stampSVGs(SLOTS)
    const ghosts = motifs(SLOTS.map((s) => [s.motif, '#c9b48a', '#c9b48a']))
    stampSprites.forEach((sp, i) => {
      const s = sp.slot, [w, hh] = sp.box
      const holder = sp.g.firstChild
      if (s.got) {
        const svg = svgs.get(s.id)
        Object.entries({ x: 0, y: 0, width: n1(w), height: n1(hh), viewBox: '0 0 120 150' }).forEach(([k, v]) => svg.setAttribute(k, v))
        holder.append(svg)
      } else {
        // a faded pencil outline where the stamp will go
        holder.append(h('svg', { x: 0, y: 0, width: n1(w), height: n1(hh), viewBox: '0 0 120 150' },
          h('path', { d: OUTLINE, fill: '#3a1220', opacity: 0.55 }),
          h('path', { d: OUTLINE, fill: 'none', stroke: '#c9b48a', 'stroke-width': 2.4, 'stroke-dasharray': '5 4', opacity: 0.55 }),
          s.secret ? M.text(60, 92, '?', { size: 56, fill: '#c9b48a', op: 0.45, weight: 600 })
            : h('g', { transform: 'translate(60 72) scale(1.15)', opacity: 0.28 }, ghosts[i])))
        sp.hover = 'ghost'
      }
    })
    // the twelve day postcards on the stand
    const paint1 = await smallImage(DAYS[0].art, 132, 198)
    const glyphs = motifs(DAYS.map((d, i) => [SLOTS[i].motif, '#fbf3e4', d.tone]))
    cardSprites.forEach((sp, i) => {
      const d = sp.day
      sp.g.firstChild.append(M.postcard({ w: 44, hh: 64, art: i === 0 ? paint1 : null, tone: d.tone, motif: glyphs[i], label: `Day ${d.n}`, rnd: seeded(500 + i) }))
    })
  })()

  // ---------- behaviour ----------
  let focused = null, station = 'room', inbox = []
  const setFocus = (id, ms = 1000) => {
    focused = id
    el.dataset.focus = id || ''
    if (!id) return room.moveTo({ x: 0, y: 0, z: 0, f: room.restF(), ox: 0 }, ms, ease.inOut)
    const a = AREAS[id], [W, H] = room.size, s = room.scale
    const mag = Math.max(1, Math.min(1.75, (0.8 * H) / (a.size[1] * s), (0.86 * W) / (a.size[0] * s)))
    return room.moveTo(room.frame(a.at[0], a.at[1], a.D, mag, a.stand), ms, ease.inOut)
  }
  room.onSprite = (id) => {
    const [kind, arg] = id.split(':')
    if (kind === 'bell') return ring()
    if (kind === 'card') return onAction?.('compose', { day: +arg, from: room.rectOf(id) })
    if (kind === 'stamp') return onAction?.('stamp', { id: arg })
    if (kind === 'album') return onAction?.('album')
    if (kind === 'desk-card') return onAction?.('compose', {})
    if (kind === 'mail') return onAction?.('mail', { day: +arg })
    if (kind === 'postbox') return onAction?.('postbox')
  }
  room.onArea = (id) => {
    if (id === 'door') return onAction?.('leave')
    if (focused !== id) { setFocus(id); onAction?.('focus', { id }); return }
    onAction?.('open', { id })
  }
  // a tap on bare floor or wall steps back from whatever you were looking at
  el.addEventListener('click', (e) => {
    if (!e.target.closest('[data-area], [data-sprite]') && focused && station === 'room') { setFocus(null); onAction?.('focus', { id: null }) }
  })
  const ring = () => {
    const b = room.sprites.get('bell').el
    b.classList.remove('ringing'); void b.offsetWidth; b.classList.add('ringing')
  }

  // the post box swallows a card with a little shiver
  const gulp = () => { const b = postbox.el; b.classList.remove('gulp'); void b.offsetWidth; b.classList.add('gulp') }

  // where the card goes in and out: the post box's mouth, or a pigeonhole
  let slotTarget = 'postbox'
  const slotPoint = () => {
    if (slotTarget === 'postbox') return room.toScreen(box.slot[0], box.slot[1], 0.62)
    const [x, y, w, hh] = pig.cells[+slotTarget - 1]
    return room.toScreen(x + w / 2, y + hh * 0.55, 0.96)
  }

  const api = {
    room, el, AREAS,
    get ready() { return Promise.all([art, room.ready]).then(() => room.ready) },
    get focused() { return focused },
    start() { art.then(() => room.start()) },
    setEnabled: (v) => room.setEnabled(v),
    focus: (id, ms) => setFocus(id, ms),
    // where the camera stands: 'room' (looking around), 'desk' (card in hand; keeps the post box in view)
    station(name, ms = 900) {
      station = name
      el.dataset.station = name
      if (name === 'desk') {
        focused = null; el.dataset.focus = ''
        const [W] = room.size, s = room.scale
        // on a narrow screen, walk right until the post box stands at the edge, beside the card
        const want = 245 - ((W / 2 - 64) * 0.62) / s
        return room.moveTo({ x: Math.max(0, room.clampX(want)), y: 0, z: 0, f: room.restF(), ox: 0 }, ms, ease.inOut)
      }
      return Promise.resolve()
    },
    // walking in from the cold: start pressed up to the door and settle back into the room
    async enter() {
      el.classList.add('shown')
      room.cam.x = 60; room.cam.y = 20; room.cam.z = 0.2; room.cam.f = 1.06; room.cam.ox = 0
      focused = null; el.dataset.focus = ''
      await room.moveTo({ x: 0, y: 0, z: 0, f: room.restF(), ox: 0 }, 1700, ease.soft)
    },
    async leave() {
      await room.moveTo({ x: 330, y: 10, z: 0.18, f: 1.1, ox: 0 }, 750, ease.in)
    },
    hide() { el.classList.remove('shown') },
    setInbox(list) {
      inbox = list
      for (const sp of mailSprites) {
        const mine = list.filter((m) => m.d === sp.hole)
        sp.el.hidden = !mine.length
        if (!mine.length) continue
        let tag = sp.el.querySelector('.mail-tag')
        if (!tag) { tag = document.createElement('span'); tag.className = 'mail-tag'; sp.el.append(tag) }
        tag.textContent = mine[0].from || 'You'
        sp.el.setAttribute('aria-label', `A postcard from ${mine[0].from || 'someone'}, in hole ${sp.hole}`)
      }
    },
    get inbox() { return inbox },
    // the postcard's way in and out (the app's flight code reads these like the village mailbox)
    setSlot(target) { slotTarget = target },
    mailboxSlot: slotPoint,
    slotEuler: () => (slotTarget === 'postbox' ? [-0.1, 0.15, 0] : [0, 0, 0]),
    hitMailbox(px, py) {
      if (station !== 'desk') return false
      const r = room.rectOf('postbox')
      return px >= r.left && px <= r.left + r.width && py >= r.top && py <= r.top + r.height
    },
    setDoor(v) { if (v > 0.5 && !api._open) { api._open = true; if (slotTarget === 'postbox') gulp() } else if (v < 0.5) api._open = false },
    setFlag() {},
    rectOf: (id) => room.rectOf(id),
    destroy() { room.destroy() },
  }
  void dispatchSign; void blank; void door; void reduced; void shade; void vary
  return api
}
