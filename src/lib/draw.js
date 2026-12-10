// Canvas painters for the 3D night scene (?world=3d). The postcard's own surfaces are in card.js.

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
