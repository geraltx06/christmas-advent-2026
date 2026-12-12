// The landscape postcard, measured off Mayank's design (Figma frame 1600x900, exported at 2x).
// Every number here is in design pixels of that 3200x1800 export, so the card can be checked
// against the mock pixel for pixel. Everything the sender types is drawn with fillText, so it is
// never parsed as markup.

import { SLOTS as BOOK } from '../album/stamps'

export const CARD = { w: 3200, h: 1800 }

// Fonts. Stand-ins until the design's own fonts are known: swap the family names here.
export const HAND = 'Doodle, "Coming Soon", "Comic Sans MS", cursive'
export const TYPE = '"Courier Prime", "Courier New", monospace'
export const INK = '#111111'
const PENCIL = 'rgba(70, 64, 58, 0.34)'

// Writing side layout
const DIVIDER = { x: 1600, y0: 182, y1: 1634, color: 'rgba(0, 0, 0, 0.2)', width: 2 }
const LABEL = { size: 55, advance: 33 } // Courier Prime: 0.6em advance
export const FIELDS = {
  // name on the "for:" line
  t: { label: 'for:', lx: 1674, base: 225, line: { y: 246, x0: 1674, x1: 2616 }, x: 1674 + 5 * 33, max: 2600,
    size: 55, min: 34, hint: 'their name', box: [1820, 120, 2680, 276] },
  // the note itself: fixed size and line pitch, wraps inside the right half
  m: { x: 1675, base: 484, pitch: 104, width: 1435, lines: 6, size: 55, hint: 'write your note here…',
    box: [1650, 400, 3150, 1040] },
  // name on the "sent by:" line
  f: { label: 'sent by:', lx: 1674, base: 1603, line: { y: 1620, x0: 1674, x1: 2628 }, x: 1674 + 8 * 33 + 10, max: 2612,
    size: 55, min: 34, hint: 'your name', box: [1920, 1490, 2680, 1650] },
}
export const FIELD_KEYS = ['t', 'm', 'f']

// Where a tap on the writing side lands. Left half is the stamp corner.
export function zoneAt(px, py) {
  if (px < DIVIDER.x) return 'stamps'
  if (py < 340) return 't'
  if (py > 1400) return 'f'
  return 'm'
}

// ---------- stamps ----------
// Three slots, as laid out in the design: centre, size and tilt (degrees, clockwise on the card).
// Later slots sit on top of earlier ones.
export const STAMP = { w: 315, h: 399, panel: [244, 320], panelColor: '#fbf5e9', bite: 14.5, pad: 24 }
export const SLOTS = [
  { x: 391.4, y: 581.0, r: -15.0 },
  { x: 663.8, y: 644.2, r: 17.7 },
  { x: 784.7, y: 934.7, r: 17.7 },
]
// `s` on a card is one stamp-book id per slot, or null for an empty slot. In a link it's the ids
// joined by commas. Older links were three characters, '0' empty or 'c' the cat (now day one).
export const NO_STAMPS = [null, null, null]
const IDS = new Set(BOOK.map((b) => b.id))
export function cleanStamps(s) {
  if (typeof s === 'string' && /^[0c]{3}$/.test(s)) return [...s].map((ch) => (ch === 'c' ? 'day-1' : null))
  const a = Array.isArray(s) ? s : String(s ?? '').split(',')
  return NO_STAMPS.map((_, i) => (IDS.has(a[i]) ? a[i] : null))
}

function perforated(ctx, x, y, w, h, r) {
  // white stock with semicircle bites centred on every edge, evenly spread, solid corners
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.fill()
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  const nx = Math.round(w / 45), ny = Math.round(h / 45)
  const sx = w / nx, sy = h / ny
  ctx.beginPath()
  for (let i = 0; i < nx; i++) {
    const cx = x + sx * (i + 0.5)
    ctx.moveTo(cx + r, y); ctx.arc(cx, y, r, 0, Math.PI * 2)
    ctx.moveTo(cx + r, y + h); ctx.arc(cx, y + h, r, 0, Math.PI * 2)
  }
  for (let j = 0; j < ny; j++) {
    const cy = y + sy * (j + 0.5)
    ctx.moveTo(x + r, cy); ctx.arc(x, cy, r, 0, Math.PI * 2)
    ctx.moveTo(x + w + r, cy); ctx.arc(x + w, cy, r, 0, Math.PI * 2)
  }
  ctx.fill()
  ctx.restore()
}

// ---------- postmark: a round date seal and wavy cancel lines, inked across the stamps ----------
// Drawn once into its own layer in design px over INK_BOX. The card gets the whole layer under the
// stamps; each stamp gets the same layer clipped to itself, so the ink runs on unbroken from card
// to stamp, and a peeled stamp takes its share of the ink with it.
const INK_BOX = [100, 240, 1200, 700]
const INK_K = 2
const SEAL = { x: 330, y: 450, r: 132 }
const INK_COLOR = 'rgba(30, 36, 72, 0.66)'
const inks = {}
function inkLayer(day) {
  // keyed on the font too, so a seal set before Courier Prime arrived gets redone once it has
  const key = day.n + (document.fonts.check(`700 30px ${TYPE}`) ? 'f' : '')
  if (inks[key]) return inks[key]
  const [x0, y0, x1, y1] = INK_BOX
  const c = document.createElement('canvas')
  c.width = (x1 - x0) * INK_K; c.height = (y1 - y0) * INK_K
  const ctx = c.getContext('2d')
  ctx.scale(INK_K, INK_K)
  ctx.translate(-x0, -y0)
  ctx.strokeStyle = ctx.fillStyle = INK_COLOR
  ctx.lineCap = 'round'
  // the seal, struck a little crooked
  ctx.save()
  ctx.translate(SEAL.x, SEAL.y)
  ctx.rotate(-0.16)
  ctx.lineWidth = 9
  ctx.beginPath(); ctx.arc(0, 0, SEAL.r, 0, Math.PI * 2); ctx.stroke()
  ctx.lineWidth = 4
  ctx.beginPath(); ctx.arc(0, 0, SEAL.r - 46, 0, Math.PI * 2); ctx.stroke()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `700 30px ${TYPE}`
  const ring = (text, r, top) => {
    // letters set around the ring between the two circles
    const step = 0.19, start = -((text.length - 1) * step) / 2
    ;[...text].forEach((ch, i) => {
      const a = start + i * step
      ctx.save()
      ctx.rotate(top ? a : -a)
      ctx.translate(0, top ? -r : r)
      ctx.fillText(ch, 0, 0)
      ctx.restore()
    })
  }
  ring('NORTH POLE', SEAL.r - 24, true)
  ring('TWELVE DAYS', SEAL.r - 24, false)
  ctx.font = `700 40px ${TYPE}`
  ctx.fillText(day.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase(), 0, -12)
  ctx.font = `700 26px ${TYPE}`
  ctx.fillText(String(day.date.getFullYear()), 0, 24)
  ctx.restore()
  // the cancel: wavy bars running off the seal and across the stamps
  ctx.lineWidth = 10
  for (let i = 0; i < 6; i++) {
    ctx.beginPath()
    for (let t = 0; t <= 690; t += 6) {
      const px = SEAL.x + SEAL.r + 22 + t, py = SEAL.y - 100 + i * 46 + Math.sin(t / 34) * 15 + t * 0.06
      t === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
    }
    ctx.stroke()
  }
  // a rubber stamp never inks evenly: knock out specks and a few thin patches
  let s = 7 + day.n * 131
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 2600; i++) {
    ctx.globalAlpha = 0.35 + rnd() * 0.65
    ctx.beginPath(); ctx.arc(x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), 0.8 + rnd() * 2.6, 0, Math.PI * 2); ctx.fill()
  }
  for (let i = 0; i < 14; i++) {
    const px = x0 + rnd() * (x1 - x0), py = y0 + rnd() * (y1 - y0), r = 30 + rnd() * 70
    const g = ctx.createRadialGradient(px, py, 0, px, py, r)
    g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = 1; ctx.fillStyle = g
    ctx.fillRect(px - r, py - r, r * 2, r * 2)
  }
  return (inks[key] = c)
}
// Ink on the card itself (call after drawStock), or on stamp `slot` (in its own design px).
export function drawPostmark(ctx, day, slot) {
  const [x0, y0, x1, y1] = INK_BOX
  ctx.save()
  if (slot) {
    const { w, h, pad } = STAMP
    ctx.globalCompositeOperation = 'source-atop'
    ctx.translate(pad + w / 2, pad + h / 2)
    ctx.rotate((-slot.r * Math.PI) / 180)
    ctx.translate(-slot.x, -slot.y)
  }
  ctx.drawImage(inkLayer(day), x0, y0, x1 - x0, y1 - y0)
  ctx.restore()
}

// One stamp, drawn at `k` times design size with a little transparent room for its shadow.
// With `ink` ({ day, slot }), the postmark lands on it where it sits on the card.
export function drawStampFace(canvas, face, k = 2, ink) {
  const { w, h, pad, bite, panel, panelColor } = STAMP
  const W = Math.round((w + pad * 2) * k), H = Math.round((h + pad * 2) * k)
  canvas.width = W; canvas.height = H
  const shape = document.createElement('canvas')
  shape.width = W; shape.height = H
  const s = shape.getContext('2d')
  s.scale(k, k)
  s.fillStyle = '#ffffff'
  perforated(s, pad, pad, w, h, bite)
  const [pw, ph] = panel
  const px = pad + (w - pw) / 2, py = pad + (h - ph) / 2
  s.fillStyle = panelColor
  s.fillRect(px, py, pw, ph)
  if (face?.complete && face.naturalWidth) {
    s.imageSmoothingQuality = 'high'
    s.drawImage(face, px, py, pw, ph)
  }
  if (ink) drawPostmark(s, ink.day, ink.slot)
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, W, H)
  // barely-there contact shadow: the design is flat, but a stuck-on stamp still sits on the card
  ctx.save()
  ctx.shadowColor = 'rgba(70, 52, 30, 0.13)'
  ctx.shadowBlur = 5 * k
  ctx.shadowOffsetY = 1.5 * k
  ctx.drawImage(shape, 0, 0)
  ctx.restore()
  ctx.drawImage(shape, 0, 0)
  return { w: w + pad * 2, h: h + pad * 2 }
}

// ---------- writing side: the printed card ----------
const WARMTH = '#fcefdc'
export function drawStock(ctx, stock) {
  const { w, h } = CARD
  ctx.fillStyle = '#f1e6d6'
  ctx.fillRect(0, 0, w, h)
  if (stock?.complete && stock.naturalWidth) ctx.drawImage(stock, 0, 0, w, h)
  // warm the stock: a soft cream multiply over the scan (lighten WARMTH to cool it back down)
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = WARMTH
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = DIVIDER.color
  ctx.fillRect(DIVIDER.x, DIVIDER.y0, DIVIDER.width, DIVIDER.y1 - DIVIDER.y0)
  ctx.fillStyle = INK
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.font = `400 ${LABEL.size}px ${TYPE}`
  for (const key of ['t', 'f']) {
    const f = FIELDS[key]
    ctx.fillRect(f.line.x0, f.line.y, f.line.x1 - f.line.x0, 2)
    ctx.fillText(f.label, f.lx, f.base)
  }
}

// ---------- writing side: what the sender writes ----------
export function wrap(ctx, text, maxW) {
  const out = []
  for (const para of String(text).split('\n')) {
    let line = ''
    for (const word of para.split(/ +/)) {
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

let measurer
const mctx = () => (measurer ||= document.createElement('canvas').getContext('2d'))
const handFont = (size) => `400 ${size}px ${HAND}`

// Does this message still fit the card's lines?
export function messageFits(text) {
  const f = FIELDS.m, ctx = mctx()
  ctx.font = handFont(f.size)
  return wrap(ctx, text, f.width).length <= f.lines
}

function ink(ctx, text, x, y) {
  // a felt pen: the stand-in font is a hair thinner than the design's, so thicken it a touch
  ctx.fillText(text, x, y)
  ctx.strokeText(text, x, y)
}

// Draws one field into its own canvas (sized to the field's box). Returns where the caret goes,
// in design pixels: [x, baseline, size].
export function drawField(canvas, key, value, { active, hints }) {
  const f = FIELDS[key]
  const [x0, y0, x1, y1] = f.box
  if (canvas.width !== x1 - x0) { canvas.width = x1 - x0; canvas.height = y1 - y0 }
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.save()
  ctx.translate(-x0, -y0)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 1.3
  ctx.fillStyle = ctx.strokeStyle = INK
  let caret
  const v = value || ''
  if (!v && hints && !active) {
    ctx.fillStyle = PENCIL
    ctx.font = handFont(f.size)
    ctx.fillText(f.hint, f.x, f.base)
  } else if (key === 'm') {
    ctx.font = handFont(f.size)
    const lines = wrap(ctx, v, f.width).slice(0, f.lines)
    lines.forEach((l, i) => ink(ctx, l, f.x, f.base + i * f.pitch))
    const li = lines.length - 1
    caret = [f.x + ctx.measureText(lines[li]).width, f.base + li * f.pitch, f.size]
  } else {
    let size = f.size
    ctx.font = handFont(size)
    while (size > f.min && f.x + ctx.measureText(v).width > f.max) { size -= 1; ctx.font = handFont(size) }
    ink(ctx, v, f.x, f.base - 3)
    caret = [f.x + ctx.measureText(v).width, f.base - 3, size]
  }
  ctx.restore()
  return caret || [f.x, key === 'm' ? f.base : f.base - 3, f.size]
}

// ---------- art side ----------
// Days without artwork yet get a labelled slot in the same landscape shape.
export function drawPlaceholderArt(ctx, day, w = 1600, h = 900) {
  ctx.fillStyle = day.tone
  ctx.fillRect(0, 0, w, h)
  const g = ctx.createRadialGradient(w * 0.5, h * 0.42, 40, w * 0.5, h * 0.5, w * 0.6)
  g.addColorStop(0, 'rgba(255,236,200,0.25)')
  g.addColorStop(1, 'rgba(0,0,0,0.22)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = 'rgba(255,244,225,0.16)'
  ctx.font = '600 520px Fraunces, Georgia, serif'
  ctx.fillText(String(day.n), w / 2, h * 0.46)
  ctx.fillStyle = '#fbf3e4'
  ctx.font = 'italic 400 64px Fraunces, Georgia, serif'
  ctx.fillText(day.line, w / 2, h * 0.78)
  ctx.font = '500 26px "Instrument Sans", system-ui, sans-serif'
  ctx.fillStyle = 'rgba(251,243,228,0.6)'
  ctx.fillText(`Artwork slot for day ${day.n}`, w / 2, h - 50)
}

// Images the card needs, loaded once and shared.
const cache = {}
export function image(src) {
  if (!src) return null
  if (!cache[src]) {
    const img = new Image()
    img.decoding = 'async'
    img.ready = new Promise((res) => { img.onload = () => res(img); img.onerror = () => res(null) })
    img.src = src
    cache[src] = img
  }
  return cache[src]
}
export const STOCK = 'art/card/stock.jpg'
export const RELIEF = 'art/card/relief.jpg'
