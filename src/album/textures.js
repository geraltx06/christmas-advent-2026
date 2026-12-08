// Procedural textures for the binder, made once on a canvas and reused as data URLs.
// Pebbled leather grain (tileable), paper tooth, and a print grain for the stamps.

let cache = null

function rng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

function leather(size = 384) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  g.fillStyle = 'rgb(122,122,122)'
  g.fillRect(0, 0, size, size)
  const r = rng(7)
  const wrap = (x, y, pad, fn) => {
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      const cx = x + ox, cy = y + oy
      if (cx < -pad || cy < -pad || cx > size + pad || cy > size + pad) continue
      fn(cx, cy)
    }
  }
  // 1. slow mottling, so the hide is not one flat colour
  for (let i = 0; i < 70; i++) {
    const x = r() * size, y = r() * size, rad = 40 + r() * 110
    const light = r() < 0.5
    wrap(x, y, rad, (cx, cy) => {
      const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rad)
      grd.addColorStop(0, light ? 'rgba(255,255,255,.02)' : 'rgba(0,0,0,.025)')
      grd.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = grd
      g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2)
    })
  }
  // 2. pebbles: irregular soft domes lit from the top left; the gaps between them read as creases
  for (let i = 0; i < 4200; i++) {
    const x = r() * size, y = r() * size
    const rad = 2.2 + r() * 3.8
    const sx = 0.7 + r() * 0.6, rot = r() * Math.PI
    wrap(x, y, 10, (cx, cy) => {
      g.save()
      g.translate(cx, cy); g.rotate(rot); g.scale(sx, 1)
      const grd = g.createRadialGradient(-rad * 0.4, -rad * 0.45, 0, 0, 0, rad)
      grd.addColorStop(0, 'rgb(158,158,158)')
      grd.addColorStop(0.5, 'rgb(132,132,132)')
      grd.addColorStop(0.85, 'rgb(112,112,112)')
      grd.addColorStop(1, 'rgba(96,96,96,0)')
      g.fillStyle = grd
      g.beginPath(); g.arc(0, 0, rad, 0, Math.PI * 2); g.fill()
      g.restore()
    })
  }
  // 3. a few long, faint wrinkles
  g.lineCap = 'round'
  for (let i = 0; i < 14; i++) {
    let x = r() * size, y = r() * size, ang = r() * Math.PI * 2
    g.beginPath(); g.moveTo(x, y)
    for (let k = 0; k < 8; k++) { ang += (r() - 0.5) * 0.8; x += Math.cos(ang) * 7; y += Math.sin(ang) * 7; g.lineTo(x, y) }
    g.strokeStyle = 'rgba(0,0,0,.07)'; g.lineWidth = 1.2; g.stroke()
  }
  return c.toDataURL('image/jpeg', 0.88)
}

function noise(size, seed, lo, hi, alpha) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  const img = g.createImageData(size, size)
  const r = rng(seed)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = lo + r() * (hi - lo)
    img.data[i] = v; img.data[i + 1] = v * 0.98; img.data[i + 2] = v * 0.94
    img.data[i + 3] = alpha === 255 ? 255 : (r() < 0.5 ? alpha : 0)
  }
  g.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}

export function textures() {
  if (cache) return cache
  if (typeof document === 'undefined') return { leather: '', paper: '', grain: '' }
  cache = {
    leather: leather(),
    paper: noise(160, 3, 242, 255, 255),
    grain: noise(120, 11, 214, 255, 255),
  }
  return cache
}
