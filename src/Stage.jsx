import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, DepthOfField, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import Postcard from './Postcard'
import World from './World'

const TAN = Math.tan(THREE.MathUtils.degToRad(15))

function Rig({ ctrl }) {
  useFrame(({ camera, size }, dt) => {
    const aspect = size.width / size.height
    const fit = Math.max(1.28 / TAN, 0.86 / (TAN * aspect))
    const z = fit * ctrl.zoom
    camera.position.z += (z - camera.position.z) * Math.min(1, dt * 5)
    const ly = ctrl.zoom > 1.1 ? -0.32 : -0.04
    camera.position.y = 0.22 + ly + 0.04
    camera.lookAt(0, ly, 0)
  })
  return null
}

export default function Stage({ ctrl, children, ...cardProps }) {
  const wrap = useRef()
  ctrl.setCursor = (c) => { if (wrap.current && !ctrl.drag) wrap.current.style.cursor = c || '' }

  useEffect(() => {
    const el = wrap.current
    const move = (e) => {
      const c = ctrl
      const now = performance.now()
      const dx = e.clientX - c.lx, dy = e.clientY - c.ly
      const dt = Math.max(8, now - c.lt) / 1000
      c.ry += dx * 0.0095
      c.rx = THREE.MathUtils.clamp(c.rx + dy * 0.006, -0.9, 0.9)
      c.vy = c.vy * 0.5 + ((dx * 0.0095) / dt) * 0.5
      c.vx = c.vx * 0.5 + ((dy * 0.006) / dt) * 0.5
      c.lx = e.clientX; c.ly = e.clientY; c.lt = now
    }
    const up = () => {
      const c = ctrl
      c.drag = false
      if (performance.now() - c.lt > 90) { c.vy = 0; c.vx = 0 }
      c.ty = Math.round((c.ry + c.vy * 0.22) / Math.PI) * Math.PI
      el.classList.remove('grabbing')
      window.removeEventListener('pointermove', move)
    }
    const down = (e) => {
      if (e.button > 0 || ctrl.flight > 0.01 || ctrl.lifted) return
      const c = ctrl
      el.style.cursor = ''
      c.drag = true; c.lx = e.clientX; c.ly = e.clientY; c.lt = performance.now()
      c.vy = 0; c.vx = 0
      el.classList.add('grabbing')
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up, { once: true })
    }
    const hover = (e) => {
      const r = el.getBoundingClientRect()
      ctrl.hx = ((e.clientX - r.left) / r.width) * 2 - 1
      ctrl.hy = ((e.clientY - r.top) / r.height) * 2 - 1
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

  return (
    <div className="stage" ref={wrap}>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ fov: 30, position: [0, 0.22, 4], near: 0.1, far: 60 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        onPointerMissed={() => ctrl.lifted && ctrl.setLifted(false)}
      >
        <Rig ctrl={ctrl} />
        {/* night: cool moonlight from behind as the key, warm lamplight only on the card in your hands */}
        <hemisphereLight args={['#6d86c6', '#1a2236', 0.35]} />
        <directionalLight
          position={[-2, 7, -9]} intensity={1.4} color="#a9c1ff" castShadow
          shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02}
          shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5}
          shadow-camera-near={1} shadow-camera-far={30}
        />
        <spotLight position={[-1.6, 2.2, 5.2]} angle={0.32} penumbra={0.9} intensity={65} color="#ffd9a8" />
        <Environment resolution={256} frames={1}>
          <color attach="background" args={['#05080f']} />
          <Lightformer form="circle" intensity={4} color="#c9d8ff" position={[-1, 6, -10]} scale={3} />
          <Lightformer intensity={0.5} color="#5d7bc4" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
          <Lightformer intensity={1.2} color="#ffb36b" position={[-5, 0, 0]} rotation-y={Math.PI / 2} scale={[3, 3, 1]} />
          <Lightformer intensity={0.6} color="#ffe2b8" position={[0, 1, 5]} scale={[4, 2, 1]} />
          <Lightformer intensity={0.35} color="#dfe8ff" position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={[20, 20, 1]} />
        </Environment>
        <Suspense fallback={null}>
          <World ctrl={ctrl} />
          <Postcard ctrl={ctrl} {...cardProps} />
        </Suspense>
        <EffectComposer multisampling={4}>
          <DepthOfField target={[0, 0, 0]} focusRange={7} bokehScale={2} />
          <Bloom mipmapBlur luminanceThreshold={1} intensity={0.85} radius={0.72} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <Vignette offset={0.32} darkness={0.55} />
        </EffectComposer>
      </Canvas>
      {children}
    </div>
  )
}
