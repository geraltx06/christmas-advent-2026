import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Postcard from './Postcard'
import Diorama, { PaperMailbox } from './Diorama'
import { portrait } from './lib/device'

const TAN = Math.tan(THREE.MathUtils.degToRad(15))

// Frames a box (centre and half-size, in card units) with the camera. Normally the whole landscape
// card with room for the hint line; while writing, the writing half comes closer (all the way
// on a phone held upright, a touch on a wide screen).
function Rig({ ctrl }) {
  const look = useMemo(() => new THREE.Vector3(0, -0.03, 0), [])
  const aim = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }, dt) => {
    const aspect = size.width / size.height
    // on wide screens the card sits a little left of centre, clear of the mailbox on the right
    let cx = aspect < 1 ? 0 : 0.1, cy = -0.03, hw = aspect < 1 ? 0.9 : 1.25, hh = 0.66
    if (ctrl.editing) {
      if (aspect < 1) { cx = 0.4; cy = 0.02; hw = 0.43; hh = 0.5 } else { cx = 0.14; hw = 1.0; hh = 0.58 }
    }
    if (ctrl.zoom > 1.1) cy = -0.2 // receiving: the card sits higher, clear of the note below it
    // breathing room around the card (1 = card fills the frame); the upright-phone writing view keeps its close-up
    // (a wide screen shows the card a little closer than it used to: 1.45 left it floating small in the room)
    let room = ctrl.editing && aspect < 1 ? 1 : aspect >= 1 && !ctrl.editing ? 1.15 : 1.45
    if (portrait) {
      // the tall card: nearly the phone's full width; while writing, close in on the lines and hold them
      // in the upper half, clear of the keyboard
      cx = 0; hh = 0.72; hw = ctrl.editing ? 0.36 : 0.4; room = ctrl.editing ? 1.05 : 1.2
      cy = ctrl.zoom > 1.1 ? -0.28 : -0.07
      if (ctrl.editing) cy = -0.21 - 0.2 * ((2 * hw * room) / aspect) // (a little lower, clear of the back arrow)
    }
    const z = Math.max(hh / TAN, hw / (TAN * aspect)) * ctrl.zoom * room
    const k = Math.min(1, dt * 5)
    aim.set(cx, cy, 0)
    look.lerp(aim, k)
    camera.position.x += (look.x - camera.position.x) * k
    camera.position.y = look.y + 0.16
    camera.position.z += (z - camera.position.z) * k
    camera.lookAt(look)
  })
  return null
}

export default function Stage({ ctrl, children, paused, cardHidden = false, ...cardProps }) {
  const wrap = useRef()
  ctrl.setCursor = (c) => { if (wrap.current && !ctrl.drag) wrap.current.style.cursor = c || '' }

  useEffect(() => {
    const el = wrap.current
    const move = (e) => {
      const c = ctrl
      const now = performance.now()
      // a press only grabs the card once it travels past a tap: a click or a resting finger
      // used to turn it a hair and flex the paper on every stray pixel
      if (!c.drag) {
        if (Math.hypot(e.clientX - c.x0, e.clientY - c.y0) < 6) return
        c.drag = true; c.lx = e.clientX; c.ly = e.clientY; c.lt = now
        // one axis per grab: turn sideways or tip up/down, never both, so it never ends up askew
        c.axis = Math.abs(e.clientX - c.x0) >= Math.abs(e.clientY - c.y0) ? 'y' : 'x'
        c.vy = 0; c.vx = 0
        el.style.cursor = ''
        el.classList.add('grabbing')
        return
      }
      const dx = c.axis === 'y' ? e.clientX - c.lx : 0, dy = c.axis === 'x' ? e.clientY - c.ly : 0
      const dt = Math.max(8, now - c.lt) / 1000
      c.ry += dx * 0.0095
      c.rx = THREE.MathUtils.clamp(c.rx + dy * 0.006, -0.9, 0.9)
      c.vy = c.vy * 0.5 + ((dx * 0.0095) / dt) * 0.5
      c.vx = c.vx * 0.5 + ((dy * 0.006) / dt) * 0.5
      c.lx = e.clientX; c.ly = e.clientY; c.lt = now
    }
    const up = () => {
      const c = ctrl
      if (c.drag) {
        c.drag = false
        if (performance.now() - c.lt > 90) { c.vy = 0; c.vx = 0 }
        c.ty = Math.round((c.ry + c.vy * 0.22) / Math.PI) * Math.PI
      }
      el.classList.remove('grabbing')
      window.removeEventListener('pointermove', move)
    }
    const down = (e) => {
      if (e.button > 0 || ctrl.flight > 0.01 || ctrl.lifted || ctrl.away) return
      const c = ctrl
      c.x0 = e.clientX; c.y0 = e.clientY
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up, { once: true })
    }
    const hover = (e) => {
      const r = el.getBoundingClientRect()
      ctrl.hx = ((e.clientX - r.left) / r.width) * 2 - 1
      ctrl.hy = ((e.clientY - r.top) / r.height) * 2 - 1
      // the paper mailbox lives in the DOM under the canvas, so hover is tested by position
      const sc = ctrl.scene || ctrl.diorama
      if (sc) {
        const x = e.clientX - r.left, y = e.clientY - r.top
        const over = !!ctrl.onMailbox && sc.hitMailbox(x, y)
        const cottage = !over && !!ctrl.onCottage && !!sc.hitCottage?.(x, y)
        if (over !== ctrl.overMailbox || cottage !== ctrl.overCottage) {
          ctrl.overMailbox = over; ctrl.overCottage = cottage
          ctrl.setCursor(over || cottage ? 'pointer' : null)
        }
      }
    }
    const leave = () => { ctrl.hx = 0; ctrl.hy = 0 }
    const wheel = (e) => { ctrl.zoom = THREE.MathUtils.clamp(ctrl.zoom * (1 + e.deltaY * 0.001), 0.72, 1.35) }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', hover)
    el.addEventListener('pointerleave', leave)
    el.addEventListener('wheel', wheel, { passive: true })
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', hover)
      el.removeEventListener('pointerleave', leave)
      el.removeEventListener('wheel', wheel)
      window.removeEventListener('pointermove', move)
    }
  }, [ctrl])

  const missed = (e) => {
    const d = ctrl.scene || ctrl.diorama, r = wrap.current.getBoundingClientRect()
    const tap = Math.hypot(e.clientX - (ctrl.x0 ?? e.clientX), e.clientY - (ctrl.y0 ?? e.clientY)) < 6
    const x = e.clientX - r.left, y = e.clientY - r.top
    if (d && tap && ctrl.onMailbox && d.hitMailbox(x, y)) ctrl.onMailbox()
    else if (ctrl.lifted) ctrl.setLifted(false)
    else if (d && tap && ctrl.onCottage && d.hitCottage?.(x, y)) ctrl.onCottage()
  }

  return (
    <div className={`stage ${cardHidden ? 'card-hidden' : ''}`} ref={wrap}>
      <Diorama ctrl={ctrl} />
      {/* when a card is open, the room behind it softens and dims, like a sheet of glass over the scene */}
      <div className="scrim" />
      <Canvas
        className="card-canvas"
        frameloop={paused ? 'never' : 'always'}
        dpr={[1, 2]}
        camera={{ fov: 30, position: [0, 0.22, 4], near: 0.1, far: 60 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        onCreated={(state) => { state.gl.toneMapping = THREE.NeutralToneMapping; if (import.meta.env.DEV) window.__r3f = state }}
        onPointerMissed={missed}
      >
        <Rig ctrl={ctrl} />
        {/* soft room light from the upper left, balanced so a card facing you shows the design's
            own colours (card materials skip tone mapping) and only shades as it turns away */}
        <hemisphereLight args={['#ffffff', '#b9b8b6', 1.64]} />
        <directionalLight position={[-2.5, 3, 6]} intensity={2.15} color="#ffffff" />
        <Suspense fallback={null}>
          <PaperMailbox ctrl={ctrl} />
          <Postcard ctrl={ctrl} {...cardProps} />
        </Suspense>
      </Canvas>
      {children}
    </div>
  )
}
