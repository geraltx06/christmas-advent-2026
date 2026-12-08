// Procedural textures for the binder, made once on a canvas and reused as data URLs.
// Pebbled leather grain (tileable), paper tooth, and a print grain for the stamps.

let cache = null

function rng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

function leather(size = 320) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  g.fillStyle = 'rgb(118,118,118)'
  g.fillRect(0, 0, size, size)
  const r = rng(7)
  // Pebbles: soft domes, lit from the top left, packed so the gaps read as creases.
  for (let i = 0; i < 2600; i++) {
    const x = r() * size, y = r() * size
    const rad = 2.6 + r() * 4.6
    const sx = 0.75 + r() * 0.5
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      const cx = x + ox, cy = y + oy
      if (cx < -12 || cy < -12 || cx > size + 12 || cy > size + 12) continue
      g.save()
      g.translate(cx, cy)
      g.rotate(r() * Math.PI)
      g.scale(sx, 1)
      const grd = g.createRadialGradient(-rad * 0.35, -rad * 0.35, 0, 0, 0, rad)
      grd.addColorStop(0, 'rgb(152,152,152)')
      grd.addColorStop(0.55, 'rgb(136,136,136)')
      grd.addColorStop(1, 'rgb(106,106,106)')
      g.fillStyle = grd
      g.beginPath(); g.arc(0, 0, rad, 0, Math.PI * 2); g.fill()
      g.restore()
    }
  }
  return c.toDataURL('image/jpeg', 0.86)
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
