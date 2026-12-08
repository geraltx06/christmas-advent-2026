import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, ToneMapping, Vignette } from '@react-three/postprocessing'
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

export default function Stage({ ctrl, children, paused, ...cardProps }) {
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
        frameloop={paused ? 'never' : 'always'}
        shadows
        dpr={[1, 2]}
        camera={{ fov: 30, position: [0, 0.22, 4], near: 0.1, far: 60 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        onPointerMissed={() => ctrl.lifted && ctrl.setLifted(false)}
      >
        <Rig ctrl={ctrl} />
        <hemisphereLight args={['#a9bde6', '#e6ecf6', 0.6]} />
        <directionalLight
          position={[2, 3.5, 4.5]} intensity={2.3} color="#fff1dd" castShadow
          shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02}
          shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4}
          shadow-camera-near={0.5} shadow-camera-far={16}
        />
        <directionalLight position={[-3, 4, -6]} intensity={0.9} color="#9db6ff" />
        <Environment resolution={256} frames={1}>
          <Lightformer intensity={2.2} color="#ffe2b8" position={[0, 3, 4]} scale={[6, 3, 1]} />
          <Lightformer intensity={1.2} color="#9fb5ff" position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[8, 4, 1]} />
          <Lightformer intensity={1.6} color="#ffb36b" position={[5, 0, 1]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} />
          <Lightformer intensity={0.6} color="#ffffff" position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={[10, 10, 1]} />
        </Environment>
        <Suspense fallback={null}>
          <World ctrl={ctrl} />
          <Postcard ctrl={ctrl} {...cardProps} />
        </Suspense>
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur luminanceThreshold={1} intensity={0.85} radius={0.72} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <Vignette offset={0.32} darkness={0.55} />
        </EffectComposer>
      </Canvas>
      {children}
    </div>
  )
}
