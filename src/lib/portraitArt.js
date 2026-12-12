// The picture side of the tall phone card. Day 1's artwork is a landscape design, so for now it is re-set
// for a tall card from its own parts (airmail stripes, gold title, the tree-and-snowman picture cut out of
// the landscape file). Days with artwork we don't know how to cut up sit whole on the paper; days without
// artwork get the labelled slot. When real tall artwork exists, draw it straight onto the canvas here instead.
import { drawPlaceholderArt, HAND, paper } from './card'

const DESIGN_W = 1600, DESIGN_H = 2800 // the card, in design px; the canvas is a scaled copy
const AIRMAIL = {
  src: 'art/day-01.jpg', title: ["Ho Ho Hopefully", "You're Having Fun"], gold: '#b08818', stripe: '#e45253',
  crop: [1070, 720, 1060, 690], // the picture, in the landscape file's own pixels
}

function stripes(ctx, y, color) {
  // slanted candy-stripes along one edge, as on the landscape design (206 wide, 315 apart, 83 deep, 45 degrees)
  ctx.fillStyle = color
  for (let x = -300; x < DESIGN_W + 100; x += 315) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 206, y); ctx.lineTo(x + 289, y + 83); ctx.lineTo(x + 83, y + 83); ctx.closePath(); ctx.fill()
  }
}

// the picture's paper-coloured edges melt into the card instead of showing as a box
function feathered(img, [sx, sy, sw, sh], w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d')
  x.drawImage(img, sx, sy, sw, sh, 0, 0, w, h)
  x.globalCompositeOperation = 'destination-in'
  let g = x.createLinearGradient(0, 0, w, 0)
  g.addColorStop(0, 'transparent'); g.addColorStop(0.1, '#000'); g.addColorStop(0.9, '#000'); g.addColorStop(1, 'transparent')
  x.fillStyle = g; x.fillRect(0, 0, w, h)
  g = x.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, 'transparent'); g.addColorStop(0.1, '#000'); g.addColorStop(0.9, '#000'); g.addColorStop(1, 'transparent')
  x.fillStyle = g; x.fillRect(0, 0, w, h)
  return c
}

// Paints the picture side onto `canvas` (any size in the card's 4:7 shape). `img` is the day's landscape artwork
// if it has any; `stock` is the paper grain.
export function drawPortraitArt(canvas, day, img, stock) {
  const ctx = canvas.getContext('2d'), k = canvas.width / DESIGN_W
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (!img) { drawPlaceholderArt(ctx, day, canvas.width, canvas.height); return }
  ctx.scale(k, k)
  ctx.fillStyle = '#ece7e3'; ctx.fillRect(0, 0, DESIGN_W, DESIGN_H)
  if (stock?.complete && stock.naturalWidth) paper(ctx, stock, DESIGN_W, DESIGN_H)
  if (day.art === AIRMAIL.src) {
    stripes(ctx, 0, AIRMAIL.stripe); stripes(ctx, DESIGN_H - 83, AIRMAIL.stripe)
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = AIRMAIL.gold
    let size = 150
    ctx.font = `400 ${size}px ${HAND}`
    while (size > 60 && AIRMAIL.title.some((l) => ctx.measureText(l).width > DESIGN_W - 240)) { size -= 4; ctx.font = `400 ${size}px ${HAND}` }
    AIRMAIL.title.forEach((l, i) => ctx.fillText(l, DESIGN_W / 2, 760 + i * size * 1.25))
    const [, , sw, sh] = AIRMAIL.crop, w = 1240, h = (sh * w) / sw
    ctx.drawImage(feathered(img, AIRMAIL.crop, Math.round(w * k), Math.round(h * k)), (DESIGN_W - w) / 2, 1330, w, h)
  } else {
    // artwork we can't re-set: the whole picture, centred on the paper
    const w = DESIGN_W - 160, h = (img.naturalHeight * w) / img.naturalWidth
    ctx.drawImage(img, 80, (DESIGN_H - h) / 2, w, h)
  }
}
