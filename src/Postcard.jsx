import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { drawWriting, drawPolaroid, drawPlaceholderArt, drawTape, fibre, zoneAt, WRITING_ZONES, POLAROID_ZONES } from './lib/draw'

// Card is portrait, 2:3 (think 4x6in). One unit = card width.
export const W = 1, H = 1.5
const T = 0.004
const PW = 0.44, PH = 0.534
const REST_CURL = 0.012
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

function bend(x, y, bx, by) {
  const cx = x / (W / 2), cy = y / (H / 2)
  return bx * 0.06 * (cx * cx - 0.33) + by * 0.05 * (cy * cy - 0.33) + REST_CURL * cx * cx
}

function face(side) {
  const g = new THREE.PlaneGeometry(W, H, 40, 60)
  if (side < 0) g.rotateY(Math.PI)
  g.translate(0, 0, (side * T) / 2)
  return g
}
function edge() {
  const pts = [], nx = 40, ny = 60
  for (let i = 0; i < nx; i++) pts.push([-W / 2 + (W * i) / nx, -H / 2])
  for (let i = 0; i < ny; i++) pts.push([W / 2, -H / 2 + (H * i) / ny])
  for (let i = 0; i < nx; i++) pts.push([W / 2 - (W * i) / nx, H / 2])
  for (let i = 0; i < ny; i++) pts.push([-W / 2, H / 2 - (H * i) / ny])
  const pos = [], idx = []
  pts.forEach(([x, y]) => pos.push(x, y, T / 2, x, y, -T / 2))
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = a + 1, c = ((i + 1) % n) * 2, d = c + 1
    idx.push(a, b, c, c, b, d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  return g
}
function applyBend(g, base, bx, by) {
  const p = g.attributes.position.array
  for (let i = 0; i < p.length; i += 3) p[i + 2] = base[i + 2] + bend(base[i], base[i + 1], bx, by)
  g.attributes.position.needsUpdate = true
  g.computeVertexNormals()
}

function canvasTex(w, h, gl) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = gl.capabilities.getMaxAnisotropy()
  return t
}

// Polaroid rest pose on the writing side: bottom-left as you read it, hanging off the edge.
const POL_POS = new THREE.Vector3(0.22, -0.37, -(T / 2 + 0.012))
const POL_PROBE = [[0, -0.1], [0.44, -0.1], [0, -0.64], [0.44, -0.64], [0.22, -0.37]]
const POL_QUAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, -0.07))

export default function Postcard({ card, day, ctrl, fontsReady, editing, caretOn, editable, onField, onStamp, onKind }) {
  const { gl, camera } = useThree()
  const group = useRef()
  const pol = useRef()

  const geos = useMemo(() => {
    const list = [face(1), face(-1), edge()]
    return list.map((g) => ({ g, base: g.attributes.position.array.slice() }))
  }, [])

  const tex = useMemo(() => {
    const t = {
      art: canvasTex(1024, 1536, gl),
      writing: canvasTex(1024, 1536, gl),
      polaroid: canvasTex(600, 728, gl),
      tape: canvasTex(256, 84, gl),
    }
    t.bump = new THREE.Texture(fibre)
    if (fibre.complete) t.bump.needsUpdate = true
    else fibre.addEventListener('load', () => { t.bump.needsUpdate = true })
    drawTape(t.tape.image.getContext('2d'))
    t.tape.needsUpdate = true
    return t
  }, [gl])

  const artImg = useRef(null)
  const [fibreReady, setFibreReady] = useState(fibre.complete)
  useEffect(() => {
    if (!fibre.complete) fibre.addEventListener('load', () => setFibreReady(true), { once: true })
  }, [])

  // art side: the artist's painting, or a labelled slot
  useEffect(() => {
    let live = true
    const paint = (img) => {
      const ctx = tex.art.image.getContext('2d')
      if (img) ctx.drawImage(img, 0, 0, 1024, 1536)
      else drawPlaceholderArt(ctx, day)
      tex.art.needsUpdate = true
    }
    artImg.current = null
    if (!day.art) { paint(null); return }
    const img = new Image()
    img.onload = () => {
      if (!live) return
      artImg.current = img
      paint(img)
      ui.current.redraw && ui.current.redraw()
    }
    img.onerror = () => live && paint(null)
    img.src = day.art
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, tex, fontsReady])

  // never culled: the card's shaders compile and its textures upload while it waits off-screen
  // behind the curtains, not in the middle of the reveal
  useLayoutEffect(() => { group.current.traverse((o) => { o.frustumCulled = false }) }, [])

  const ui = useRef({})
  ui.current.redraw = () => {
    const state = { active: editing, caretOn, hints: editable }
    drawWriting(tex.writing.image.getContext('2d'), card, day, artImg.current, state)
    tex.writing.needsUpdate = true
    drawPolaroid(tex.polaroid.image.getContext('2d'), { ...card, hintB: editable && !card.b }, state)
    tex.polaroid.needsUpdate = true
  }
  useEffect(() => { ui.current.redraw() }, [card, day, tex, fontsReady, fibreReady, editing, caretOn, editable])

  const tmp = useMemo(() => ({
    qc: new THREE.Quaternion(), e: new THREE.Euler(), m: new THREE.Matrix4(), inv: new THREE.Matrix4(),
    tp: new THREE.Vector3(), tq: new THREE.Quaternion(), s: new THREE.Vector3(), one: new THREE.Vector3(1, 1, 1),
    wq: new THREE.Quaternion(), wp: new THREE.Vector3(), p0: new THREE.Vector3(), p1: new THREE.Vector3(),
    last: { bx: 9, by: 9 },
  }), [])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30)
    const c = ctrl
    const t = state.clock.elapsedTime

    // rotation spring toward the nearest face, unless the hand is on the card
    if (!c.drag) {
      c.vy += ((c.ty - c.ry) * 70 - c.vy * 9) * dt
      c.ry += c.vy * dt
      c.vx += ((0 - c.rx) * 60 - c.vx * 9) * dt
      c.rx += c.vx * dt
    } else if (performance.now() - c.lt > 60) { c.vy *= 0.8; c.vx *= 0.8 }

    if (!c.held) {
      c.vp += (((c.away ? -2.9 : 0) - c.y) * 36 - c.vp * 8) * dt
      c.y += c.vp * dt
    }

    const live = !c.drag && !c.lifted && !c.editing && c.flight < 0.01
    const k = Math.min(1, dt * 4)
    c.tiltX += ((live ? -c.hy * 0.12 : 0) - c.tiltX) * k
    c.tiltY += ((live ? c.hx * 0.2 : 0) - c.tiltY) * k
    const sway = reduced ? 0 : Math.sin(t * 0.7) * 0.03

    // paper flex follows how fast the card is turning
    const kb = Math.min(1, dt * 12)
    c.bx += (THREE.MathUtils.clamp(-c.vy * 0.08, -1, 1) - c.bx) * kb
    c.by += (THREE.MathUtils.clamp(c.vx * 0.08, -1, 1) - c.by) * kb
    if (Math.abs(c.bx - tmp.last.bx) + Math.abs(c.by - tmp.last.by) > 0.002) {
      geos.forEach(({ g, base }) => applyBend(g, base, c.bx, c.by))
      tmp.last.bx = c.bx; tmp.last.by = c.by
    }

    // flight to / from the mailbox
    const dir = Math.sign(c.flightTo - c.flight)
    c.flight = THREE.MathUtils.clamp(c.flight + dir * dt * 0.75, 0, 1)
    const f = THREE.MathUtils.smootherstep(c.flight, 0, 1)
    tmp.e.set(c.rx + c.tiltX, c.ry + c.tiltY + sway, reduced ? 0 : Math.sin(t * 0.5) * 0.012)
    tmp.qc.setFromEuler(tmp.e)
    const g = group.current
    tmp.p0.set(0, c.y + (reduced ? 0 : Math.sin(t * 0.9) * 0.015), 0)
    if (c.slot && f > 0) {
      // lift up, swing round to the front of the mailbox, slide in through the door
      const a = (1 - f) ** 3, b = 3 * f * (1 - f) ** 2, cc = 3 * f * f * (1 - f), d = f ** 3
      const P1 = tmp.p1.set(tmp.p0.x + 0.2, tmp.p0.y + 0.7, tmp.p0.z + 0.4)
      for (const ax of ['x', 'y', 'z']) g.position[ax] = tmp.p0[ax] * a + P1[ax] * b + c.slotOut[ax] * cc + c.slot[ax] * d
      g.quaternion.copy(tmp.qc).slerp(c.slotQuat, Math.min(1, f * 1.6))
      g.scale.setScalar(THREE.MathUtils.lerp(1, 0.22, Math.min(1, f * 1.3)))
      g.visible = c.flight < 0.995
    } else {
      g.position.copy(tmp.p0)
      g.quaternion.copy(tmp.qc)
      g.scale.setScalar(1)
      g.visible = true
    }

    // polaroid: rides along, or is held up to the camera
    const p = pol.current
    if (c.lifted && c.flight < 0.01) {
      tmp.wp.set(0.05, 0.02, camera.position.z - 2.05)
      tmp.wq.setFromEuler(tmp.e.set(0.05, -0.12, 0.04))
      g.updateMatrixWorld()
      tmp.m.compose(tmp.wp, tmp.wq, tmp.one)
      tmp.inv.copy(g.matrixWorld).invert()
      tmp.m.premultiply(tmp.inv).decompose(tmp.tp, tmp.tq, tmp.s)
    } else {
      tmp.tp.copy(POL_POS)
      // keep the photo clear of the paper wherever the card flexes under it
      let lo = Infinity
      for (const [x, y] of POL_PROBE) lo = Math.min(lo, bend(x, y, c.bx, c.by))
      tmp.tp.z += lo
      tmp.tq.copy(POL_QUAT)
    }
    const kp = 1 - Math.exp(-dt * 9)
    p.position.lerp(tmp.tp, kp)
    p.quaternion.slerp(tmp.tq, kp)
  })

  const tap = (fn) => (e) => {
    if (e.delta > 6 || ctrl.flight > 0.01) return
    e.stopPropagation()
    fn(e)
  }
  const px = (e, w, h) => (e.uv ? [e.uv.x * w, (1 - e.uv.y) * h] : [-1, -1])
  const onArt = tap(() => (ctrl.lifted ? ctrl.setLifted(false) : ctrl.flip()))
  const onWriting = tap((e) => {
    if (ctrl.lifted) return ctrl.setLifted(false)
    const justStopped = performance.now() - (ctrl.blurAt || 0) < 350
    if (!editable) return ctrl.flip()
    // anywhere on the writing side picks up the pen: the nearest line gets it
    const [tx, ty] = px(e, 1024, 1536)
    const z = zoneAt(WRITING_ZONES, tx, ty) || (ty < 880 ? 'm' : ty < 1160 ? 't' : 'f')
    if (z === 'stamp') onStamp()
    else if (!justStopped || z !== ctrl.editing) onField(z)
  })
  const onPol = tap((e) => {
    if (!ctrl.lifted) return ctrl.setLifted(true)
    if (!editable) return ctrl.setLifted(false)
    const z = zoneAt(POLAROID_ZONES, ...px(e, 600, 728))
    if (z === 'cover') onKind()
    else if (z) onField(z)
    else ctrl.setLifted(false)
  })
  // cursor hints: text cursor over lines you can write on
  const hover = (zones, w, h, only) => (e) => {
    if (!editable || ctrl.drag) return
    const z = only === false ? null : zoneAt(zones, ...px(e, w, h))
    ctrl.setCursor?.(z === 'stamp' || z === 'cover' ? 'pointer' : z ? 'text' : null)
  }
  const unhover = () => ctrl.setCursor?.(null)

  return (
    <group ref={group}>
      <mesh geometry={geos[0].g} castShadow receiveShadow onClick={onArt}>
        <meshStandardMaterial map={tex.art} roughness={0.55} envMapIntensity={0.6} bumpMap={tex.bump} bumpScale={0.35} />
      </mesh>
      <mesh geometry={geos[1].g} castShadow receiveShadow onClick={onWriting}
        onPointerMove={hover(WRITING_ZONES, 1024, 1536)} onPointerOut={unhover}>
        <meshStandardMaterial map={tex.writing} roughness={0.92} envMapIntensity={0.3} bumpMap={tex.bump} bumpScale={0.6} />
      </mesh>
      <mesh geometry={geos[2].g} castShadow>
        <meshStandardMaterial color="#efe7d8" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <group ref={pol} position={POL_POS} quaternion={POL_QUAT}>
        <mesh castShadow receiveShadow onClick={onPol} position={[0, 0, 0.0006]}
          onPointerMove={(e) => (ctrl.lifted ? hover(POLAROID_ZONES, 600, 728)(e) : ctrl.setCursor?.('pointer'))} onPointerOut={unhover}>
          <planeGeometry args={[PW, PH]} />
          <meshStandardMaterial map={tex.polaroid} roughness={0.32} envMapIntensity={0.9} />
        </mesh>
        <mesh castShadow onClick={onPol} rotation={[0, Math.PI, 0]} position={[0, 0, -0.0006]}>
          <planeGeometry args={[PW, PH]} />
          <meshStandardMaterial color="#e9e7e1" roughness={0.8} />
        </mesh>
        <mesh position={[0.03, PH / 2 - 0.012, 0.0016]} rotation={[0, 0, 0.1]}>
          <planeGeometry args={[0.17, 0.056]} />
          <meshStandardMaterial map={tex.tape} transparent roughness={0.7} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}
