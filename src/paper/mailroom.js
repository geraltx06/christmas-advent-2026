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
const ROWS = [0.985, 0.9, 0.82, 0.74, 0.66, 0.58, 0.515, 0.44, 0.37] // the floor's ground rows, back to front
const RUG = { X0: 560, X1: 1040, y0: FLOOR(0.78), y1: FLOOR(0.46) } // the rug under the desk, on the floor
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

  // ---------- the stage: back wall, then wings, ground rows and borders stepping towards you ----------
  // Built like a toy theatre: every wall, floor and ceiling piece is a flat sheet of card standing at
  // its own depth, so the room reads as layers of paper rather than a box drawn in perspective.
  const wall = room.flat('wall', 1, [140, 86, 1470, 716])
  const wg = M.createWindowGarland({ seed: 14 }), sill = M.createSillThings({ seed: 15 })
  wall.add(M.createBackWall({}), wg.g, sill.g)
  addLive(wall, 'flame', sill.flame[0] - 22, sill.flame[1] - 24, 44, 44)
  wg.lights.forEach(([x, y], i) => i % 2 === 0 && addLive(wall, `twinkle t${i % 5}`, x - 9, y - 9, 18, 18))

  // how far left and right a sheet at depth D can come into view, over every place the camera goes
  // (worked out for phone, tablet and desktop screens: rest, panning, each department, the desk, the door)
  const left = (D) => 10 - 230 / D, rightEdge = (D) => 1575 + 210 / D
  const ground = (D) => {
    const i = ROWS.indexOf(D), next = ROWS[i + 1], nextTop = next ? FLOOR(next) : 1100
    const bottom = next ? nextTop + 110 : 1140, top = FLOOR(D), x0 = left(D), x1 = rightEdge(D)
    const rug = RUG.y0 < nextTop && RUG.y1 > top ? { ...RUG, back: RUG.y0 >= top, front: RUG.y1 <= nextTop } : null
    room.flat(`floor-${D}`, D, [x0, top - 14, x1, bottom], { q: 0.85 }).add(M.createFloorRow({ D, x0, x1, bottom, seed: 50 + i, rug }))
  }
  const border = (D, bottom, seed) => {
    const x0 = left(D), x1 = rightEdge(D)
    room.flat(`border-${D}`, D, [x0, -70, x1, bottom + 44], { q: 0.85 }).add(M.createBorder({ bottom, x0, x1, top: -70, seed }))
  }
  const wing = (side, D, edge, seed, things, top) => {
    const l = side === 'left', span = l ? edge - left(D) + 10 : rightEdge(D) - edge + 10
    const L = room.flat(`wing-${side}-${D}`, D, l ? [edge - span, top - 20, edge + 52, FLOOR(D) + 60] : [edge - 14, top - 20, edge + span, FLOOR(D) + 60], { q: 0.9 })
    L.add(M.createWing({ side, edge, D, span, top, seed, things }))
    return L
  }
  ground(0.985)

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

  // ---------- the side walls (wings) and the ceiling (borders), stepping forward in pairs ----------
  border(0.95, 134, 42)
  ground(0.9)
  wing('left', 0.9, 322, 22, [M.frame(208, 160, 48, 62, M.scenes.portrait()), M.sconce(262, 270, 1)], 60)
  const right = wing('right', 0.9, 1292, 23, [M.createDoor({ x: 1326, y: FLOOR(0.9) - 300, w: 100, hh: 300 }), M.frame(1344, 178, 62, 74, M.scenes.pillarBox())], 60)
  const door = room.area(right, 'door', [1300, FLOOR(0.9) - 332, 1446, FLOOR(0.9)], { label: 'Go back outside' })
  addLive(right, 'area-glow', 1290, FLOOR(0.9) - 360, 170, 380).dataset.for = 'door'
  border(0.85, 110, 43)
  ground(0.82)
  wing('left', 0.76, 200, 24, [M.frame(118, 176, 54, 42, M.scenes.snowyHill())], 30)
  wing('right', 0.76, 1450, 25, [M.frame(1490, 196, 58, 48, M.scenes.stampSheet())], 30)
  border(0.75, 84, 44)
  ground(0.74)

  // ---------- postcard stand ----------
  const gal = room.flat('gallery', 0.72, [140, 250, 440, 700])
  const stand = M.createPostcardStand({ x0: 160, x1: 412, top: 290, floor: FLOOR(0.72) })
  gal.add(stand.g)
  room.area(gal, 'gallery', [158, 278, 414, FLOOR(0.72)], { label: AREAS.gallery.label })
  addLive(gal, 'area-glow', 130, 270, 310, 430).dataset.for = 'gallery'
  const cardSprites = stand.slots.map((s, i) => {
    const rnd = seeded(400 + i), day = DAYS[i]
    const g = h('g', { transform: `translate(${n1(s.x + (rnd() - 0.5) * 4)} ${n1(s.y)}) rotate(${n1((rnd() - 0.5) * 7)})` })
    const sp = room.sprite(gal, `card:${day.n}`, g, { shadow: T.big, area: 'gallery', label: `Day ${day.n} postcard: ${day.line}`, pad: 10 })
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
    stand.ledges.forEach((y, r) => gal.add(M.cardR(268, y + 1, 36, 9, M.PAPER, T.thin, rnd, { amp: 0.3, grain: 0.4 }),
      M.text(286, y + 8, `Days ${r * 3 + 1}–${r * 3 + 3}`, { size: 5.6, fill: M.WOOD.deep, italic: true })))
  }
  ground(0.66)

  // ---------- post box ----------
  const pb = room.flat('postbox', 0.62, [1110, 470, 1270, 736])
  const box = M.createPostBox({ x: 1188, floor: FLOOR(0.62), hh: 214, r: 42 })
  const postbox = room.sprite(pb, 'postbox', box.g, { shadow: T.big, area: 'incoming', label: 'The post box', hover: 'nudge', pad: 16 })
  ground(0.58)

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
    for (const x of LANTERNS) hang.add(h('g', { filter: cut(T.big), transform: `translate(${x} 196)` }, M.hangingLantern(170)))
  }
  const dispatchSign = room.sprite(hang, 'sign:dispatch', h('g', { transform: 'translate(800 150)' }, M.hangingSign(150, 'Dispatch', { color: M.POSTRED, len: 120 })),
    { shadow: T.big, area: 'dispatch', hover: 'swing', role: 'img', pad: 10 })
  for (const x of LANTERNS) addLive(hang, 'lantern-glow', x - 44, 148, 88, 88)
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
  ground(0.515)

  // ---------- the tree in the corner ----------
  const tr = room.flat('tree', 0.5, [1290, 330, 1600, 800])
  {
    const y = FLOOR(0.5) - 18
    tr.add(O.createChristmasTree({ x: 1450, y, height: 380, width: 230, seed: 12, depth: 'deco' }),
      M.tub(1450, y),
      O.createGift({ x: 1376, y: y + 20, width: 40, height: 30, color: M.BERRY, ribbon: M.BRASS, seed: 1, depth: 'deco' }),
      O.createGift({ x: 1520, y: y + 20, width: 34, height: 40, color: '#efe2c4', ribbon: '#a8323d', seed: 2, depth: 'deco' }),
      O.createGift({ x: 1412, y: y + 22, width: 26, height: 18, color: C.forest, ribbon: M.BRASS, seed: 3, depth: 'deco' }))
    const rnd = seeded(141)
    for (let i = 0; i < 10; i++) {
      const t = 0.15 + rnd() * 0.75, hy = y - 380 * (1 - t) - 20, hw = 115 * t * 0.85
      addLive(tr, `twinkle t${i % 5}`, 1450 + (rnd() * 2 - 1) * hw - 12, hy - 12, 24, 24)
    }
  }
  ground(0.44)

  // ---------- the dispatch desk ----------
  const desk = room.flat('desk', 0.42, [436, 420, 1166, 905])
  const deskTop = 652
  const dk = M.createDesk({ x0: 470, x1: 1130, topY: deskTop, floor: FLOOR(0.42) })
  room.area(desk, 'dispatch', [470, 600, 1130, FLOOR(0.42)], { label: AREAS.dispatch.label })
  addLive(desk, 'area-glow', 470, 520, 660, 340).dataset.for = 'dispatch'
  {
    const rnd = seeded(151), y = deskTop - 6
    desk.add(dk.g)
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
  ground(0.37)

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
    // the pigeonholes' mail is laid out once the room is built (setInbox may come in before that)
    start() { art.then(() => room.start()); room.ready.then(() => api.setInbox(inbox)) },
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
      if (!mailSprites.every((sp) => sp.el)) return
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
