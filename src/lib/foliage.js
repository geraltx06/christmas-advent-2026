import * as THREE from 'three'

// Seeded random so the forest looks the same on every load.
export function seeded(seed = 7) {
  let s = seed
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0
    return ((s >>> 0) % 100000) / 100000
  }
}

// A painted fir branch on a transparent card: base at the bottom, tip at the top.
// needle > 1 thickens the needles so far trees keep their coverage once mipmapped
export function branchTexture(gl, { snow = 0.35, seed = 3, needle = 1 } = {}) {
  const rnd = seeded(seed)
  const W = 256, H = 512
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const x = c.getContext('2d')
  x.lineCap = 'round'
  const greens = ['#1b4a2e', '#22573a', '#2b6443', '#16402a', '#2f6d42', '#1f5034', '#3a7a4c']
  const twigs = [[128, 506, 128, 18, 4]]
  for (let i = 0; i < 10; i++) {
    const y = 470 - i * 44, s = i % 2 ? 1 : -1, len = 96 - i * 6
    twigs.push([128, y, 128 + s * len * 0.82, y - len * 0.7, 2.4])
    if (i < 7) twigs.push([128 + s * len * 0.4, y - len * 0.28, 128 + s * len * 0.75, y - len * 0.85, 1.6])
  }
  const tops = []
  for (const [x0, y0, x1, y1, sw] of twigs) {
    x.strokeStyle = '#3a2a1c'; x.lineWidth = sw
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke()
    const L = Math.hypot(x1 - x0, y1 - y0), dir = Math.atan2(y1 - y0, x1 - x0)
    const n = Math.floor(L / 3)
    for (let k = 0; k < n; k++) {
      const t = k / n, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t
      for (const side of [-1, 1]) {
        const a = dir + side * (0.75 + rnd() * 0.35)
        const len = (sw > 3 ? 30 : 24) * (1 - t * 0.45) * (0.8 + rnd() * 0.4)
        x.strokeStyle = greens[Math.floor(rnd() * greens.length)]
        x.lineWidth = (1.6 + rnd() * 1.2) * needle
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); x.stroke()
        if (rnd() < 0.08) tops.push([px + Math.cos(a) * len * 0.5, py + Math.sin(a) * len * 0.5])
      }
    }
  }
  // light catching needle tips
  x.globalAlpha = 0.5
  for (let i = 0; i < 260; i++) {
    x.fillStyle = rnd() < 0.5 ? '#5d9a62' : '#4b8a58'
    x.fillRect(rnd() * W, rnd() * H, 1.5, 3)
  }
  x.globalAlpha = 1
  // snow resting along the twigs
  for (const [px, py] of tops) {
    if (rnd() > snow * 2.2) continue
    const r = 3 + rnd() * 7
    const g = x.createRadialGradient(px, py, 0, px, py, r)
    g.addColorStop(0, 'rgba(246,249,255,0.95)'); g.addColorStop(0.7, 'rgba(235,242,252,0.8)'); g.addColorStop(1, 'rgba(235,242,252,0)')
    x.fillStyle = g
    x.beginPath(); x.ellipse(px, py, r * 1.4, r, 0, 0, Math.PI * 2); x.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = gl.capabilities.getMaxAnisotropy()
  return t
}

// Unit card: width along X, length along -Z, face up, base at the origin.
export function branchGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 1, 4)
  g.translate(0, 0.5, 0)
  g.rotateX(-Math.PI / 2)
  // a little arch so the card reads as a branch from the side
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const z = -p.getZ(i)
    p.setY(i, Math.sin(z * Math.PI) * 0.06)
  }
  g.computeVertexNormals()
  return g
}

// Lay out a fir: returns instance matrices plus a few branch tips for decorations.
export function firLayout({ height = 3.3, radius = 1.2, levels = 34, density = 12, rnd = seeded(11) }) {
  const o = new THREE.Object3D()
  const mats = [], tips = []
  for (let l = 0; l < levels; l++) {
    const y = 0.45 + (l / (levels - 1)) * (height - 0.6)
    const rel = (y - 0.45) / (height - 0.6)
    const R = radius * Math.pow(1 - rel, 1.05) + 0.07
    const count = Math.max(4, Math.round(4 + R * density))
    for (let j = 0; j < count; j++) {
      const a = (j / count) * Math.PI * 2 + l * 0.71 + (rnd() - 0.5) * 0.4
      const L = R * (0.95 + rnd() * 0.25) + 0.08
      const w = 0.22 + L * 0.3
      const droop = 0.12 + (1 - rel) * 0.38 + rnd() * 0.12
      const roll = (rnd() - 0.5) * 0.5
      for (let k = 0; k < 2; k++) {
        o.position.set(0, y, 0)
        o.rotation.set(-droop, -a - Math.PI / 2, roll + k * Math.PI / 2, 'YXZ')
        o.scale.set(k ? w * 0.6 : w, 1, L)
        o.updateMatrix()
        mats.push(o.matrix.clone())
      }
      const reach = L * (0.7 + rnd() * 0.2)
      tips.push({ p: new THREE.Vector3(Math.cos(a) * reach * Math.cos(droop), y - reach * Math.sin(droop), Math.sin(a) * reach * Math.cos(droop)), rel })
    }
  }
  return { mats, tips }
}
