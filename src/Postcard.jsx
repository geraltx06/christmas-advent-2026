import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { CARD, FIELDS, paper, FIELD_KEYS, SLOTS, STOCK, RELIEF, drawStock, drawField, drawStampFace, drawPostmark, drawPlaceholderArt, zoneAt, image, WARMTH } from './lib/card'
import { CARD_W as W, CARD_H as H, bend, bendZ, cardMaterial } from './lib/bend'
import { stampImage } from './album/stampImage'
import { small, portrait } from './lib/device'
import { drawPortraitArt } from './lib/portraitArt'

// Landscape card, 16:9 like the design (a tall 4:7 one on a phone held upright). One unit = 2000 design px; card is 1.6 x 0.9 (0.8 x 1.4).
export { W, H }
const T = 0.005
const U = W / CARD.w
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------- geometry (all in card space; the art side faces +z, the writing side -z) ----------
function face(side) {
  const g = new THREE.PlaneGeometry(W, H, 48, 28)
  if (side < 0) g.rotateY(Math.PI)
  g.translate(0, 0, (side * T) / 2)
  return g
}
function edge() {
  const pts = [], nx = 48, ny = 28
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
  g.computeVertexNormals()
  return g
}
// design px on the writing side -> card space (the side is seen from behind, so x mirrors)
const cardX = (px) => -(px - CARD.w / 2) * U
const cardY = (py) => (CARD.h / 2 - py) * U
// a flat patch lying on the writing side, covering a box of design px
function patch([x0, y0, x1, y1], lift) {
  const w = (x1 - x0) * U, h = (y1 - y0) * U
  const g = new THREE.PlaneGeometry(w, h, Math.max(2, Math.round(w / 0.05)), Math.max(2, Math.round(h / 0.05)))
  g.translate(((x0 + x1) / 2 - CARD.w / 2) * U, (CARD.h / 2 - (y0 + y1) / 2) * U, lift)
  g.rotateY(Math.PI)
  g.translate(0, 0, -T / 2)
  return g
}

function tex(source, gl, { color = true } = {}) {
  const t = source instanceof HTMLCanvasElement ? new THREE.CanvasTexture(source) : new THREE.Texture(source)
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy())
  t.needsUpdate = true
  return t
}
// the card's printed sides are drawn at full design size, or half of it on phones (still finer than the screen)
const K = small ? 0.5 : 1
const fit = (img) => {
  if (!small || img.naturalWidth <= CARD.w * K) return img
  const c = canvas(CARD.w * K, Math.round((img.naturalHeight * CARD.w * K) / img.naturalWidth))
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c
}
const canvas = (w = 2, h = 2) => Object.assign(document.createElement('canvas'), { width: w, height: h })

// ---------- stamps: stuck on, peeled off ----------
const STAMP_K = 2
function Stamps({ stamps, day, fontsReady, editable, ctrl, onPeel, tapGuard, hover }) {
  const { gl } = useThree()
  const meshes = useRef([])
  const set = useMemo(() => {
    const size = drawStampFace(canvas(), null, STAMP_K)
    const base = new THREE.PlaneGeometry(size.w * U, size.h * U, 6, 8)
    return {
      size, base,
      slots: SLOTS.map((s, i) => {
        // each slot has its own face: the postmark falls differently on each stamp
        const c = canvas()
        drawStampFace(c, null, STAMP_K)
        const map = tex(c, gl)
        map.premultiplyAlpha = true
        const geo = base.clone()
        const mat = cardMaterial(new THREE.MeshStandardMaterial({
          map, transparent: true, depthWrite: false, premultipliedAlpha: true, roughness: 0.8, metalness: 0,
          envMapIntensity: 0, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 - i,
        }), { unpremultiply: true, sharpen: -0.4 })
        return { c, map, geo, mat, p: 0, v: 0, shown: -1, s }
      }),
      m: new THREE.Matrix4(), t: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(),
      v: new THREE.Vector3(), sc: new THREE.Vector3(), nm: new THREE.Matrix3(),
    }
  }, [gl])

  // each slot shows the stamp stuck there, postmarked for the day. An emptied slot keeps its old
  // face, so a peeled stamp lifts away as itself.
  const ids = stamps.join()
  useEffect(() => {
    let live = true
    set.slots.forEach((sl, i) => {
      if (!stamps[i]) return
      stampImage(stamps[i]).then((img) => {
        if (!live) return
        drawStampFace(sl.c, img, STAMP_K, { day, slot: sl.s })
        sl.map.needsUpdate = true
      })
    })
    return () => { live = false }
  }, [set, day, fontsReady, ids]) // eslint-disable-line react-hooks/exhaustive-deps

  // first render: stamps already on the card sit there without animating in
  const first = useRef(true)
  useEffect(() => {
    if (first.current) set.slots.forEach((sl, i) => { sl.p = stamps[i] ? 1 : 0 })
    first.current = false
  }, [stamps, set])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30)
    set.slots.forEach((sl, i) => {
      const target = stamps[i] ? 1 : 0
      // springy: a stamp slaps down with a little give, and lifts away when peeled
      if (reduced) { sl.p = target; sl.v = 0 } else {
        sl.v += ((target - sl.p) * 260 - sl.v * (target ? 20 : 26)) * dt
        sl.p += sl.v * dt
      }
      const settled = Math.abs(target - sl.p) < 0.0005 && Math.abs(sl.v) < 0.001
      if (settled) { sl.p = target; sl.v = 0 }
      const mesh = meshes.current[i]
      if (!mesh) return
      mesh.visible = sl.p > 0.002
      if (!mesh.visible || (settled && sl.shown === sl.p)) return
      sl.shown = sl.p
      // away: 1 when off the card, 0 when stuck; a hair below 0 on the overshoot is the press
      const away = 1 - THREE.MathUtils.clamp(sl.p, 0, 1.15)
      const lift = 0.0009 + i * 0.0003 + Math.max(0, away) * 0.07
      const scale = 1 + away * 0.14
      const rz = (-sl.s.r * Math.PI) / 180 + Math.max(0, away) * (i % 2 ? 0.35 : -0.35)
      // pose on the writing side (seen from its front), then turned onto the card's back
      set.t.makeTranslation(0, 0, -T / 2).multiply(set.m.makeRotationY(Math.PI))
      set.t.multiply(set.m.makeTranslation((sl.s.x - CARD.w / 2) * U, (CARD.h / 2 - sl.s.y) * U, lift))
      set.t.multiply(set.m.makeRotationFromEuler(set.e.set(Math.max(0, away) * 0.5, Math.max(0, away) * -0.25, rz)))
      set.t.multiply(set.m.makeScale(scale, scale, 1))
      const src = set.base.attributes.position.array
      const pos = sl.geo.attributes.position, nor = sl.geo.attributes.normal
      set.nm.getNormalMatrix(set.t)
      for (let k = 0; k < pos.count; k++) {
        set.v.set(src[k * 3], src[k * 3 + 1], src[k * 3 + 2]).applyMatrix4(set.t)
        pos.setXYZ(k, set.v.x, set.v.y, set.v.z)
        set.v.set(0, 0, 1).applyMatrix3(set.nm).normalize()
        nor.setXYZ(k, set.v.x, set.v.y, set.v.z)
      }
      pos.needsUpdate = true; nor.needsUpdate = true
      sl.geo.computeBoundingSphere()
      sl.mat.opacity = THREE.MathUtils.clamp(sl.p * 2.2, 0, 1)
    })
  })

  return set.slots.map((sl, i) => (
    <mesh key={i} ref={(m) => { meshes.current[i] = m }} geometry={sl.geo} material={sl.mat} renderOrder={3 + i}
      frustumCulled={false}
      onClick={tapGuard((e) => {
        if (!stamps[i]) return false // empty slot: let the tap fall through to the card
        if (!editable) { ctrl.flip(); return }
        onPeel(i)
      })}
      onPointerMove={(e) => { if (stamps[i] && editable) { e.stopPropagation(); hover('pointer') } }} />
  ))
}

// ---------- the card ----------
export default function Postcard({ card, day, ctrl, fontsReady, editing, editable, onField, onStick, onPeel }) {
  const { gl, camera } = useThree()
  const group = useRef()
  const caret = useRef()

  const geos = useMemo(() => ({
    art: face(1), writing: face(-1), edge: edge(),
    fields: Object.fromEntries(FIELD_KEYS.map((k) => [k, patch(FIELDS[k].box, 0.0006)])),
  }), [])

  const T_ = useMemo(() => {
    const writing = canvas(CARD.w * K, CARD.h * K)
    const art = portrait ? canvas(1200, 2100) : canvas(1600, 900)
    const fields = Object.fromEntries(FIELD_KEYS.map((k) => {
      const c = canvas(FIELDS[k].box[2] - FIELDS[k].box[0], FIELDS[k].box[3] - FIELDS[k].box[1])
      const t = tex(c, gl)
      t.premultiplyAlpha = true
      return [k, { c, t, caret: [0, 0, 0] }]
    }))
    return { writingCanvas: writing, writing: tex(writing, gl), artCanvas: art, art: tex(art, gl), fields }
  }, [gl])

  const mats = useMemo(() => {
    // one warm paper for both faces and the edge (WARMTH in lib/card.js)
    const paper = { color: WARMTH, roughness: 0.86, metalness: 0, envMapIntensity: 0, toneMapped: false, bumpScale: 0.55 }
    return {
      art: cardMaterial(new THREE.MeshStandardMaterial({ ...paper, map: T_.art })),
      writing: cardMaterial(new THREE.MeshStandardMaterial({ ...paper, map: T_.writing })),
      edge: cardMaterial(new THREE.MeshStandardMaterial({ color: new THREE.Color('#e9e3dc').multiply(new THREE.Color(WARMTH)), roughness: 0.9, toneMapped: false })),
      fields: Object.fromEntries(FIELD_KEYS.map((k) => [k, cardMaterial(new THREE.MeshStandardMaterial({
        map: T_.fields[k].t, transparent: true, depthWrite: false, premultipliedAlpha: true, roughness: 0.7,
        metalness: 0, envMapIntensity: 0, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      }), { unpremultiply: true })])),
      caret: new THREE.MeshBasicMaterial({ color: '#111111', toneMapped: false, transparent: true, depthWrite: false }),
    }
  }, [T_])

  // paper relief, shared by both faces
  const [ready, setReady] = useState({ stock: false, art: false })
  useEffect(() => {
    const relief = image(RELIEF)
    relief.ready.then((img) => {
      if (!img) return
      let src = img
      if (portrait) { src = canvas(CARD.w / 2, CARD.h / 2); paper(src.getContext('2d'), img, src.width, src.height) } // the paper's grain, turned with the card
      const t = tex(src, gl, { color: false })
      mats.art.bumpMap = t; mats.writing.bumpMap = t
      mats.art.needsUpdate = true; mats.writing.needsUpdate = true
    })
  }, [gl, mats])

  // writing side: the printed stock, lines and labels (drawn once fonts and paper are in)
  useEffect(() => {
    let live = true
    const stock = image(STOCK)
    stock.ready.then(() => {
      if (!live) return
      const ctx = T_.writingCanvas.getContext('2d')
      ctx.setTransform(K, 0, 0, K, 0, 0)
      drawStock(ctx, stock)
      drawPostmark(ctx, day)
      T_.writing.needsUpdate = true
      setReady((r) => ({ ...r, stock: true }))
    })
    return () => { live = false }
  }, [T_, day, fontsReady])

  // art side: the day's artwork, or a labelled slot. A new picture gets a new GPU texture (its
  // storage is sized once), and the old one is let go.
  useEffect(() => {
    let live = true
    const paint = (img, stock) => {
      if (portrait) drawPortraitArt(T_.artCanvas, day, img, stock)
      else if (!img) drawPlaceholderArt(T_.artCanvas.getContext('2d'), day)
      const old = mats.art.map
      mats.art.map = tex(img && !portrait ? fit(img) : T_.artCanvas, gl)
      if (old !== T_.art) old.dispose()
      setReady((r) => ({ ...r, art: true }))
    }
    if (!day.art) paint(null)
    else Promise.all([image(day.art).ready, image(STOCK).ready]).then(([img, stock]) => live && paint(img, stock))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, T_, mats, gl, !day.art && fontsReady])

  // let the app hold the curtain until the card's pictures are on it
  useEffect(() => { if (ready.stock && ready.art) ctrl.markCardReady?.() }, [ready, ctrl])

  // what the sender writes: each field is its own small texture, so a keystroke uploads only that
  const blink = useRef(0)
  const redraw = (k) => {
    const f = T_.fields[k]
    f.caret = drawField(f.c, k, card[k], { active: editing === k, hints: editable })
    f.t.needsUpdate = true
    blink.current = performance.now()
  }
  useEffect(() => redraw('t'), [card.t, editing === 't', editable, fontsReady, T_]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => redraw('m'), [card.m, editing === 'm', editable, fontsReady, T_]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => redraw('f'), [card.f, editing === 'f', editable, fontsReady, T_]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => redraw('s'), [card.s.join(), editable, T_]) // eslint-disable-line react-hooks/exhaustive-deps

  // dev only: where a point on the writing side is on screen (for scripted recordings)
  if (import.meta.env.DEV) {
    ctrl.toScreen = (px, py) => {
      const v = new THREE.Vector3(cardX(px), cardY(py), -T / 2)
      group.current.localToWorld(v).project(camera)
      return [(v.x * 0.5 + 0.5) * gl.domElement.clientWidth, (-v.y * 0.5 + 0.5) * gl.domElement.clientHeight]
    }
  }

  // never culled: the card's shaders compile and its textures upload while it waits off-screen
  // behind the curtains, not in the middle of the reveal
  useLayoutEffect(() => { group.current.traverse((o) => { o.frustumCulled = false }) }, [])

  const tmp = useMemo(() => ({
    qc: new THREE.Quaternion(), e: new THREE.Euler(), p0: new THREE.Vector3(), p1: new THREE.Vector3(),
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

    // a little life when idle; perfectly still while writing so the ink stays crisp
    const calm = c.editing || reduced
    const live = !c.drag && !c.editing && c.flight < 0.01
    const k = Math.min(1, dt * 4)
    c.tiltX += ((live ? -c.hy * 0.08 : 0) - c.tiltX) * k
    c.tiltY += ((live ? c.hx * 0.12 : 0) - c.tiltY) * k
    c.calm = THREE.MathUtils.lerp(c.calm ?? 0, calm ? 1 : 0, Math.min(1, dt * 3))
    const idle = 1 - c.calm
    const sway = Math.sin(t * 0.7) * 0.018 * idle

    // paper flex follows how fast the card is turning
    const kb = Math.min(1, dt * 12)
    c.bx += (THREE.MathUtils.clamp(-c.vy * 0.08, -1, 1) - c.bx) * kb
    c.by += (THREE.MathUtils.clamp(c.vx * 0.08, -1, 1) - c.by) * kb
    bend.value.x = c.bx
    bend.value.y = c.by

    // flight to / from the mailbox
    const dir = Math.sign(c.flightTo - c.flight)
    c.flight = THREE.MathUtils.clamp(c.flight + dir * dt * 0.75, 0, 1)
    const f = THREE.MathUtils.smootherstep(c.flight, 0, 1)
    tmp.e.set(c.rx + c.tiltX, c.ry + c.tiltY + sway, Math.sin(t * 0.5) * 0.006 * idle)
    tmp.qc.setFromEuler(tmp.e)
    const g = group.current
    tmp.p0.set(0, c.y + Math.sin(t * 0.9) * 0.01 * idle, 0)
    if (c.slot && f > 0) {
      // lift up, swing round to the front of the mailbox, slide in through the door
      const a = (1 - f) ** 3, b = 3 * f * (1 - f) ** 2, cc = 3 * f * f * (1 - f), d = f ** 3
      const P1 = tmp.p1.set(tmp.p0.x + 0.2, tmp.p0.y + 0.7, tmp.p0.z + 0.4)
      for (const ax of ['x', 'y', 'z']) g.position[ax] = tmp.p0[ax] * a + P1[ax] * b + c.slotOut[ax] * cc + c.slot[ax] * d
      g.quaternion.copy(tmp.qc).slerp(c.slotQuat, Math.min(1, f * 1.6))
      g.scale.setScalar(THREE.MathUtils.lerp(1, 0.14, Math.min(1, f * 1.3)))
      g.visible = c.flight < 0.995
    } else {
      g.position.copy(tmp.p0)
      g.quaternion.copy(tmp.qc)
      g.scale.setScalar(1)
      g.visible = true
    }

    // caret: a pen tip that blinks at the end of the line being written
    const cm = caret.current
    const on = !!editing && ((performance.now() - blink.current) % 1060) < 600
    cm.visible = on
    if (on) {
      const [x, base, size] = T_.fields[editing].caret
      const cx = cardX(x + 6), cy = cardY(base - size * 0.32)
      cm.position.set(cx, cy, -(T / 2 + 0.0012) + bendZ(cx, cy))
      cm.scale.set(3 * U, size * 0.92 * U, 1)
    }
  })

  // ---------- touch ----------
  const tapGuard = (fn) => (e) => {
    if (e.delta > 6 || ctrl.flight > 0.01) return
    if (fn(e) === false) return
    e.stopPropagation()
  }
  const uvPx = (e) => (e.uv ? [e.uv.x * CARD.w, (1 - e.uv.y) * CARD.h] : [-1, -1])
  const hover = (c) => ctrl.setCursor?.(c)
  const onArt = tapGuard(() => ctrl.flip())
  const onWriting = tapGuard((e) => {
    if (!editable) return ctrl.flip()
    const z = zoneAt(...uvPx(e), card.s)
    if (z === 'stamps') return onStick()
    if (z === 'blank') return // only the dashed stamp squares take a tap in the stamp corner
    // anywhere on the right half picks up the pen: the nearest line gets it
    const justStopped = performance.now() - (ctrl.blurAt || 0) < 350
    if (!justStopped || z !== ctrl.editing) onField(z)
  })
  const hoverWriting = (e) => {
    if (!editable || ctrl.drag) return
    const z = zoneAt(...uvPx(e), card.s)
    hover(z === 'stamps' ? 'pointer' : z === 'blank' ? null : 'text')
  }
  const none = () => null

  return (
    <group ref={group}>
      <mesh geometry={geos.art} material={mats.art} onClick={onArt} />
      <mesh geometry={geos.writing} material={mats.writing} onClick={onWriting} onPointerMove={hoverWriting} onPointerOut={() => hover(null)} />
      <mesh geometry={geos.edge} material={mats.edge} raycast={none} />
      {FIELD_KEYS.map((k) => <mesh key={k} geometry={geos.fields[k]} material={mats.fields[k]} renderOrder={2} raycast={none} />)}
      <Stamps stamps={card.s} day={day} fontsReady={fontsReady} editable={editable} ctrl={ctrl} onPeel={onPeel} tapGuard={tapGuard} hover={hover} />
      <mesh ref={caret} material={mats.caret} rotation={[0, Math.PI, 0]} renderOrder={8} raycast={none} visible={false}>
        <planeGeometry args={[1, 1]} />
      </mesh>
    </group>
  )
}
