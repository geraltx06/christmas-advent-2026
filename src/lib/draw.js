// Canvas painters for every printed surface. Everything the sender types is drawn
// with fillText, so it is never parsed as markup.

export const PAPER = '#f0e2c6'
const PENCIL = 'rgba(70,60,45,0.38)'

// Tappable regions, in texture pixels (x0, y0, x1, y1).
export const WRITING_ZONES = {
  stamp: [770, 40, 984, 298],
  m: [40, 290, 780, 860],
  t: [530, 900, 990, 1030],
  f: [530, 1280, 990, 1410],
}
export const POLAROID_ZONES = {
  b: [36, 36, 564, 120],
  cover: [36, 120, 564, 564],
  ti: [20, 570, 580, 650],
  n: [20, 650, 580, 720],
}
export function zoneAt(zones, x, y) {
  for (const [k, [x0, y0, x1, y1]] of Object.entries(zones)) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return k
  return null
}
function caret(ctx, x, baseline, size) {
  ctx.save()
  ctx.fillStyle = INK
  ctx.fillRect(x + 4, baseline - size * 0.78, Math.max(3, size * 0.06), size * 0.92)
  ctx.restore()
}
function activeWash(ctx, [x0, y0, x1, y1]) {
  ctx.save()
  ctx.fillStyle = 'rgba(255,236,170,0.28)'
  ctx.beginPath()
  ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 18)
  ctx.fill()
  ctx.restore()
}

// Paper fibre scan (Texturelabs Paper 178): light fibres on black, portrait 1024x1536.
export const fibre = typeof Image !== 'undefined' ? Object.assign(new Image(), { src: 'art/paper-fibre.jpg' }) : null
let fibreInv
function inverted() {
  if (fibreInv || !fibre?.complete || !fibre.naturalWidth) return fibreInv
  fibreInv = document.createElement('canvas')
  fibreInv.width = 1024; fibreInv.height = 1536
  const x = fibreInv.getContext('2d')
  x.drawImage(fibre, 0, 0, 1024, 1536)
  x.globalCompositeOperation = 'difference'
  x.fillStyle = '#fff'
  x.fillRect(0, 0, 1024, 1536)
  return fibreInv
}
function addFibre(ctx, w, h) {
  if (!fibre?.complete || !fibre.naturalWidth) return
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = 0.22
  ctx.drawImage(inverted(), 0, 0, w, h)
  ctx.globalCompositeOperation = 'screen'
  ctx.globalAlpha = 0.55
  ctx.drawImage(fibre, 0, 0, w, h)
  ctx.restore()
}
export const INK = '#22345a'

let grainCanvas
function grain() {
  if (grainCanvas) return grainCanvas
  grainCanvas = document.createElement('canvas')
  grainCanvas.width = grainCanvas.height = 256
  const g = grainCanvas.getContext('2d')
  const img = g.createImageData(256, 256)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 90
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v
    img.data[i + 3] = 22
  }
  g.putImageData(img, 0, 0)
  return grainCanvas
}
function addGrain(ctx, w, h) {
  ctx.save()
  ctx.fillStyle = ctx.createPattern(grain(), 'repeat')
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

function hash(s) {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return Math.abs(h)
}

export function wrap(ctx, text, maxW) {
  const out = []
  for (const para of String(text).split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      let w = word
      while (ctx.measureText(w).width > maxW && w.length > 1) {
        let cut = w.length - 1
        while (cut > 1 && ctx.measureText(w.slice(0, cut)).width > maxW) cut--
        if (line) { out.push(line); line = '' }
        out.push(w.slice(0, cut)); w = w.slice(cut)
      }
      const test = line ? line + ' ' + w : w
      if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w } else line = test
    }
    out.push(line)
  }
  return out
}

function fitText(ctx, text, font, maxW, start, min) {
  let s = start
  ctx.font = font(s)
  while (s > min && ctx.measureText(text).width > maxW) { s -= 2; ctx.font = font(s) }
  return s
}

// ---------- art side ----------
export function drawPlaceholderArt(ctx, day, w = 1024, h = 1536) {
  ctx.fillStyle = day.tone
  ctx.fillRect(0, 0, w, h)
  const g = ctx.createRadialGradient(w * 0.5, h * 0.38, 40, w * 0.5, h * 0.45, h * 0.75)
  g.addColorStop(0, 'rgba(255,236,200,0.28)')
  g.addColorStop(1, 'rgba(0,0,0,0.25)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(255,244,225,0.16)'
  ctx.font = '600 900px Fraunces, Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(day.n), w / 2, h * 0.44)
  ctx.fillStyle = '#fbf3e4'
  ctx.font = 'italic 400 64px Fraunces, Georgia, serif'
  wrap(ctx, day.line, w - 200).forEach((l, i) => ctx.fillText(l, w / 2, h * 0.8 + i * 76))
  ctx.font = '500 26px "Instrument Sans", system-ui, sans-serif'
  ctx.fillStyle = 'rgba(251,243,228,0.6)'
  ctx.fillText(`Artwork slot for day ${day.n}`, w / 2, h - 70)
  addGrain(ctx, w, h)
}

// ---------- writing side ----------
function drawStamp(ctx, x, y, w, h, day, art) {
  ctx.save()
  ctx.shadowColor = 'rgba(60,40,20,0.18)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 3
  ctx.fillStyle = '#fffdf8'
  ctx.fillRect(x, y, w, h)
  ctx.restore()
  // perforations
  ctx.fillStyle = PAPER
  const r = 7, step = 21
  for (let px = x; px <= x + w; px += step) { dot(ctx, px, y, r); dot(ctx, px, y + h, r) }
  for (let py = y; py <= y + h; py += step) { dot(ctx, x, py, r); dot(ctx, x + w, py, r) }
  const ix = x + 18, iy = y + 18, iw = w - 36, ih = h - 36
  if (art) {
    // the cottage window corner of the painting makes a sweet stamp
    const sw = art.width * 0.42, sh = sw * (ih / iw)
    ctx.drawImage(art, art.width * 0.56, art.height * 0.06, sw, sh, ix, iy, iw, ih)
  } else {
    ctx.fillStyle = day.tone
    ctx.fillRect(ix, iy, iw, ih)
  }
  const fade = ctx.createLinearGradient(0, iy + ih * 0.5, 0, iy + ih)
  fade.addColorStop(0, 'rgba(0,0,0,0)')
  fade.addColorStop(1, 'rgba(10,15,30,0.65)')
  ctx.fillStyle = fade
  ctx.fillRect(ix, iy, iw, ih)
  ctx.fillStyle = '#fff8ec'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = '600 64px Fraunces, Georgia, serif'
  ctx.fillText(String(day.n), ix + 12, iy + ih - 16)
  ctx.font = 'italic 400 20px Fraunces, Georgia, serif'
  ctx.textAlign = 'right'
  ctx.fillText('of twelve', ix + iw - 10, iy + ih - 18)
}
function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill() }

function drawPostmark(ctx, cx, cy, day) {
  ctx.save()
  ctx.strokeStyle = 'rgba(38,44,78,0.55)'
  ctx.fillStyle = 'rgba(38,44,78,0.6)'
  ctx.lineWidth = 4
  ctx.translate(cx, cy)
  ctx.rotate(-0.18)
  ctx.beginPath(); ctx.arc(0, 0, 86, 0, Math.PI * 2); ctx.stroke()
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.arc(0, 0, 72, 0, Math.PI * 2); ctx.stroke()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '600 30px Fraunces, Georgia, serif'
  ctx.fillText(day.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase(), 0, -8)
  ctx.font = '400 20px Fraunces, Georgia, serif'
  ctx.fillText(String(day.date.getFullYear()), 0, 24)
  // wavy cancel lines across the stamp
  ctx.lineWidth = 4
  for (let k = 0; k < 4; k++) {
    ctx.beginPath()
    for (let t = 0; t <= 250; t += 6) {
      const px = 96 + t, py = -42 + k * 26 + Math.sin(t / 22) * 7
      t === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
    }
    ctx.stroke()
  }
  ctx.restore()
}

export function drawWriting(ctx, card, day, art, ui = {}, w = 1024, h = 1536) {
  const { active, caretOn, hints } = ui
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, w, h)
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75)
  vg.addColorStop(0, 'rgba(255,255,255,0)')
  vg.addColorStop(1, 'rgba(140,90,40,0.26)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, w, h)
  // a little foxing, like card stock that sat in a drawer
  for (let i = 0; i < 14; i++) {
    const fx = (Math.sin(i * 91.7) * 0.5 + 0.5) * w, fy = (Math.sin(i * 47.3 + 2) * 0.5 + 0.5) * h
    const fr = 30 + (Math.sin(i * 13.1) * 0.5 + 0.5) * 90
    const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr)
    fg.addColorStop(0, 'rgba(160,110,50,0.10)'); fg.addColorStop(1, 'rgba(160,110,50,0)')
    ctx.fillStyle = fg
    ctx.fillRect(fx - fr, fy - fr, fr * 2, fr * 2)
  }
  addFibre(ctx, w, h)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#8b7d68'
  ctx.font = 'italic 400 32px Fraunces, Georgia, serif'
  ctx.fillText(`Day ${day.n} of twelve`, 64, 96)
  ctx.fillStyle = '#a69882'
  ctx.font = '400 24px Fraunces, Georgia, serif'
  ctx.fillText(day.line, 64, 134)

  drawStamp(ctx, 786, 56, 182, 226, day, art)
  drawPostmark(ctx, 690, 236, day)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  // message, auto-fitted into its block
  if (active && WRITING_ZONES[active]) activeWash(ctx, WRITING_ZONES[active])
  const mx = 64, my = 350, mw = 690, mh = 470
  const msg = card.m || ''
  let size = 66, lines
  for (; size >= 34; size -= 2) {
    ctx.font = `500 ${size}px Caveat, cursive`
    lines = wrap(ctx, msg, mw)
    if (lines.length * size * 1.12 <= mh) break
  }
  if (!msg && hints && active !== 'm') {
    ctx.fillStyle = PENCIL
    ctx.font = '500 52px Caveat, cursive'
    ctx.fillText('Tap here to write your note…', mx, my)
  } else {
    ctx.fillStyle = INK
    lines.forEach((l, i) => ctx.fillText(l, mx, my + i * size * 1.12))
    if (active === 'm' && caretOn) {
      const li = lines.length - 1
      caret(ctx, mx + ctx.measureText(lines[li]).width, my + li * size * 1.12, size)
    }
  }

  // address block
  ctx.strokeStyle = '#d6cab5'
  ctx.lineWidth = 2
  for (const ly of [1000, 1100, 1200, 1380]) {
    ctx.beginPath(); ctx.moveTo(548, ly); ctx.lineTo(962, ly); ctx.stroke()
  }
  ctx.fillStyle = '#8b7d68'
  ctx.font = 'italic 400 30px Fraunces, Georgia, serif'
  ctx.fillText('To', 548, 988)
  ctx.fillText('From', 548, 1368)
  const nameLine = (key, x, y, max, start, hint) => {
    const v = card[key] || ''
    if (!v && hints && active !== key) {
      ctx.fillStyle = PENCIL
      ctx.font = '500 52px Caveat, cursive'
      ctx.fillText(hint, x, y)
      return
    }
    ctx.fillStyle = INK
    const sz = fitText(ctx, v, (s) => `700 ${s}px Caveat, cursive`, max, start, 40)
    ctx.fillText(v, x, y)
    if (active === key && caretOn) caret(ctx, x + ctx.measureText(v).width, y, sz)
  }
  nameLine('t', 596, 986, 360, 76, 'their name')
  nameLine('f', 626, 1366, 330, 70, 'your name')

  ctx.fillStyle = '#b3a690'
  ctx.textAlign = 'right'
  ctx.font = '400 20px Fraunces, Georgia, serif'
  ctx.fillText(`Twelve Days Postcard Co. · no. ${String(day.n).padStart(2, '0')}`, 962, 1480)
  addGrain(ctx, w, h)
}

// ---------- polaroid ----------
function drawCover(ctx, x, y, s, card) {
  const title = card.ti || 'Untitled'
  const hue = hash(title.toLowerCase()) % 360
  ctx.save()
  ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip()
  if (card.k === 'song') {
    ctx.fillStyle = `hsl(${hue},32%,16%)`
    ctx.fillRect(x, y, s, s)
    const cx = x + s * 0.56, cy = y + s * 0.6, R = s * 0.36
    ctx.fillStyle = '#0d0d10'
    dot(ctx, cx, cy, R)
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'
    ctx.lineWidth = 1.5
    for (let r = R * 0.38; r < R - 4; r += 6) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke() }
    const sheen = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R)
    sheen.addColorStop(0.35, 'rgba(255,255,255,0)')
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.12)')
    sheen.addColorStop(0.65, 'rgba(255,255,255,0)')
    ctx.fillStyle = sheen
    dot(ctx, cx, cy, R)
    ctx.fillStyle = `hsl(${hue},62%,56%)`
    dot(ctx, cx, cy, R * 0.32)
    ctx.fillStyle = `hsl(${hue},32%,16%)`
    dot(ctx, cx, cy, 6)
    ctx.fillStyle = '#fff6e8'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    const ts = fitText(ctx, title, (z) => `600 ${z}px Fraunces, Georgia, serif`, s * 0.86, 52, 24)
    ctx.fillText(title, x + 28, y + 26)
    ctx.font = '500 26px "Instrument Sans", system-ui, sans-serif'
    ctx.fillStyle = 'rgba(255,246,232,0.7)'
    ctx.fillText(card.b || (card.hintB ? 'tap to add the artist' : ''), x + 28, y + 34 + ts)
  } else {
    const g = ctx.createLinearGradient(0, y, 0, y + s)
    g.addColorStop(0, `hsl(${hue},40%,18%)`)
    g.addColorStop(1, `hsl(${(hue + 35) % 360},55%,46%)`)
    ctx.fillStyle = g
    ctx.fillRect(x, y, s, s)
    ctx.fillStyle = `hsl(${(hue + 30) % 360},75%,72%)`
    dot(ctx, x + s * 0.66, y + s * 0.4, s * 0.17)
    ctx.fillStyle = `hsl(${hue},35%,12%)`
    ctx.beginPath()
    ctx.moveTo(x, y + s * 0.72)
    for (let t = 0; t <= 1.001; t += 0.05) ctx.lineTo(x + s * t, y + s * (0.66 + Math.sin(t * 5 + hue) * 0.05))
    ctx.lineTo(x + s, y + s); ctx.lineTo(x, y + s); ctx.fill()
    ctx.fillStyle = '#fff6e8'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = 'italic 400 24px Fraunces, Georgia, serif'
    ctx.fillText(card.b || (card.hintB ? 'tap to add the year' : ''), x + 28, y + 50)
    ctx.font = '600 64px Fraunces, Georgia, serif'
    let ts = 64, lines
    for (; ts >= 30; ts -= 4) {
      ctx.font = `600 ${ts}px Fraunces, Georgia, serif`
      lines = wrap(ctx, title, s - 56)
      if (lines.length <= 3) break
    }
    lines.slice(0, 3).reverse().forEach((l, i) => ctx.fillText(l, x + 28, y + s - 30 - i * ts * 1.02))
  }
  addGrain(ctx, s + x, s + y)
  ctx.restore()
}

function drawUndeveloped(ctx, x, y, s) {
  const g = ctx.createLinearGradient(x, y, x + s, y + s)
  g.addColorStop(0, '#2a2622'); g.addColorStop(0.6, '#3b3129'); g.addColorStop(1, '#4a3a2c')
  ctx.fillStyle = g
  ctx.fillRect(x, y, s, s)
  ctx.fillStyle = 'rgba(255,240,215,0.55)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '500 46px Caveat, cursive'
  ctx.fillText('still developing…', x + s / 2, y + s / 2 - 22)
  ctx.font = 'italic 400 24px Fraunces, Georgia, serif'
  ctx.fillText('name a film or a song below', x + s / 2, y + s / 2 + 26)
  addGrain(ctx, x + s, y + s)
}

export function drawPolaroid(ctx, card, ui = {}, w = 600, h = 728) {
  const { active, caretOn, hints } = ui
  ctx.fillStyle = '#fbfaf6'
  ctx.fillRect(0, 0, w, h)
  if (card.ti || active === 'ti') drawCover(ctx, 36, 36, 528, card)
  else drawUndeveloped(ctx, 36, 36, 528)
  ctx.strokeStyle = 'rgba(0,0,0,0.08)'
  ctx.lineWidth = 2
  ctx.strokeRect(36, 36, 528, 528)
  if (active && POLAROID_ZONES[active] && active !== 'b') activeWash(ctx, POLAROID_ZONES[active])
  if (active === 'b') { ctx.strokeStyle = 'rgba(255,236,170,0.9)'; ctx.lineWidth = 4; ctx.strokeRect(44, 44, 512, 70) }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const line = (text, key, y, font, start, min, color, hint) => {
    if (!card[key] && hints && active !== key) {
      ctx.fillStyle = PENCIL
      ctx.font = font(Math.min(start, 40))
      ctx.fillText(hint, w / 2, y)
      return
    }
    ctx.fillStyle = color
    const sz = fitText(ctx, text, font, 520, start, min)
    ctx.fillText(text, w / 2, y)
    if (active === key && caretOn) caret(ctx, w / 2 + ctx.measureText(text).width / 2, y, sz)
  }
  const verb = card.k === 'song' ? 'Listen' : 'Watch'
  line(`${verb}: ${card.ti || ''}`, 'ti', 628, (s) => `700 ${s}px Caveat, cursive`, 50, 28, INK, `${verb}: tap to name it`)
  line(card.n || '', 'n', 684, (s) => `500 ${s}px Caveat, cursive`, 38, 24, '#5b6476', 'add a little note')
  addGrain(ctx, w, h)
}

export function drawTape(ctx, w = 256, h = 84) {
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(238,226,196,0.82)'
  ctx.beginPath()
  ctx.moveTo(6, 4)
  for (let x = 6; x <= w - 6; x += 16) ctx.lineTo(x, 4 + Math.random() * 3)
  for (let y = 4; y <= h - 4; y += 7) ctx.lineTo(w - 6 + (Math.random() - 0.5) * 8, y)
  for (let x = w - 6; x >= 6; x -= 16) ctx.lineTo(x, h - 4 - Math.random() * 3)
  for (let y = h - 4; y >= 4; y -= 7) ctx.lineTo(6 + (Math.random() - 0.5) * 8, y)
  ctx.fill()
}

export function drawLettering(ctx, w = 1024, h = 512) {
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#fbf3e6'
  ctx.textAlign = 'center'
  ctx.font = 'italic 400 64px Fraunces, Georgia, serif'
  ctx.fillText('Postcards to', w / 2, 150)
  ctx.font = '700 190px Caveat, cursive'
  ctx.fillText('Anyone', w / 2, 330)
  ctx.font = '600 44px Fraunces, Georgia, serif'
  ctx.fillText('Twelve Days Post', w / 2, 430)
}

export function drawStripes(ctx, w = 128, h = 256) {
  ctx.fillStyle = '#fbf6ee'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#c4262e'
  for (let k = -3; k < 4; k++) {
    ctx.beginPath()
    const y = k * 128
    ctx.moveTo(0, y); ctx.lineTo(w, y + 128); ctx.lineTo(w, y + 192); ctx.lineTo(0, y + 64)
    ctx.fill()
  }
}
