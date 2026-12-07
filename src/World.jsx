import { useMemo, useRef, useLayoutEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { drawLettering, drawStripes } from './lib/draw'
import { branchTexture, branchGeometry, firLayout, seeded } from './lib/foliage'

export const GROUND = -1.25
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const _rand = (() => { let s = 7; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5), ((s >>> 0) % 10000) / 10000) })()

function texFrom(w, h, paint, gl) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  paint(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = gl.capabilities.getMaxAnisotropy()
  return t
}

// ---------------- mailbox ----------------
const MB = { w: 0.36, hs: 0.2, L: 0.62, pole: 1.02 }
function profile() {
  const s = new THREE.Shape()
  s.moveTo(-MB.w / 2, 0)
  s.lineTo(MB.w / 2, 0)
  s.lineTo(MB.w / 2, MB.hs)
  s.absarc(0, MB.hs, MB.w / 2, 0, Math.PI, false)
  s.lineTo(-MB.w / 2, 0)
  return s
}

function Mailbox({ ctrl, ...props }) {
  const { gl } = useThree()
  const root = useRef(), door = useRef(), flag = useRef()
  const geo = useMemo(() => {
    const body = new THREE.ExtrudeGeometry(profile(), { depth: MB.L, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 64 })
    body.translate(0, 0, -MB.L / 2)
    const lid = new THREE.ExtrudeGeometry(profile(), { depth: 0.014, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 32 })
    lid.scale(1.04, 1.04, 1)
    const hole = new THREE.ShapeGeometry(profile(), 32)
    // lumpy snow resting on the curved roof
    const r = MB.w / 2 + 0.006
    const snow = new THREE.CylinderGeometry(r, r, MB.L * 0.94, 64, 6, true, Math.PI - 1.05, 2.1)
    snow.rotateX(Math.PI / 2)
    const p = snow.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const up = Math.max(0, y / r)
      const k = 1 + (0.03 + Math.sin(z * 31 + x * 17) * 0.02 + Math.sin(z * 9) * 0.03) * up * up
      p.setXYZ(i, x * k, y * k + up * up * 0.02, z)
    }
    snow.computeVertexNormals()
    return { body, lid, hole, snow }
  }, [])
  const tex = useMemo(() => {
    const letters = texFrom(1024, 512, (c) => drawLettering(c), gl)
    const stripes = texFrom(128, 256, (c) => drawStripes(c), gl)
    stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping
    stripes.repeat.set(1, 4)
    return { letters, stripes }
  }, [gl])

  // tell the card where the door is
  useLayoutEffect(() => {
    const g = root.current
    g.updateMatrixWorld(true)
    const q = new THREE.Quaternion()
    g.getWorldQuaternion(q)
    const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))
    ctrl.slotQuat = new THREE.Quaternion().setFromRotationMatrix(basis).premultiply(q)
    const y = MB.pole + MB.hs * 0.6
    ctrl.slot = g.localToWorld(new THREE.Vector3(0, y, -0.05))
    ctrl.slotOut = g.localToWorld(new THREE.Vector3(0, y + 0.05, MB.L / 2 + 0.75))
  })

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 7)
    ctrl.door += (ctrl.doorTo - ctrl.door) * k
    ctrl.flag += (ctrl.flagTo - ctrl.flag) * (1 - Math.exp(-dt * 5))
    door.current.rotation.x = ctrl.door * 1.75
    flag.current.rotation.x = -Math.PI / 2 * (1 - ctrl.flag)
  })

  const red = <meshPhysicalMaterial color="#b0141f" roughness={0.38} metalness={0.3} clearcoat={1} clearcoatRoughness={0.12} envMapIntensity={1.2} />
  const steel = <meshStandardMaterial color="#3a3d44" roughness={0.45} metalness={0.8} />
  const click = (e) => { if (e.delta > 6) return; e.stopPropagation(); ctrl.onMailbox?.() }
  return (
    <group ref={root} {...props} onClick={click}
      onPointerOver={(e) => { e.stopPropagation(); ctrl.onMailbox && ctrl.setCursor?.('pointer') }}
      onPointerOut={() => ctrl.setCursor?.(null)}>
      <mesh position={[0, MB.pole / 2, 0]} castShadow>
        <cylinderGeometry args={[0.032, 0.032, MB.pole, 48]} />
        <meshPhysicalMaterial map={tex.stripes} roughness={0.3} clearcoat={1} clearcoatRoughness={0.1} />
      </mesh>
      <Bow position={[0, MB.pole * 0.78, 0.04]} />
      <Boughs position={[0, 0, 0]} />
      <group position={[0, MB.pole, 0]}>
        <mesh geometry={geo.body} castShadow receiveShadow>{red}</mesh>
        <mesh position={[0, -0.018, 0]} castShadow><boxGeometry args={[0.22, 0.03, MB.L * 0.7]} />{steel}</mesh>
        <mesh geometry={geo.snow} position={[0, MB.hs, -0.01]} castShadow receiveShadow>
          <meshStandardMaterial color="#f1f5fb" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
        {[-1, 1].map((sx) => [-0.22, 0, 0.22].map((z) => (
          <mesh key={sx + ':' + z} position={[sx * (MB.w / 2 + 0.006), 0.025, z]}><sphereGeometry args={[0.007, 10, 8]} />{steel}</mesh>
        )))}
        <mesh position={[0, 0.006, MB.L / 2 + 0.012]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.008, 0.008, MB.w * 0.9, 12]} />{steel}</mesh>
        <mesh geometry={geo.hole} position={[0, 0, MB.L / 2 + 0.0095]}>
          <meshBasicMaterial color="#140a0a" />
        </mesh>
        <group ref={door} position={[0, 0, MB.L / 2 + 0.011]}>
          <mesh geometry={geo.lid} castShadow>{red}</mesh>
          <mesh position={[0, MB.hs + 0.08, 0.03]}>
            <boxGeometry args={[0.07, 0.025, 0.03]} />
            <meshStandardMaterial color="#d8ab4a" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
        <mesh position={[MB.w / 2 + 0.0105, MB.hs * 0.78, -0.02]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.5, 0.25]} />
          <meshStandardMaterial map={tex.letters} transparent roughness={0.4} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
        <group ref={flag} position={[MB.w / 2 + 0.03, 0.08, MB.L / 2 - 0.14]}>
          <mesh position={[0, 0.14, 0]} castShadow>
            <boxGeometry args={[0.014, 0.28, 0.014]} />
            <meshStandardMaterial color="#d8ab4a" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.25, -0.05]} castShadow>
            <boxGeometry args={[0.012, 0.075, 0.1]} />
            <meshStandardMaterial color="#d8ab4a" metalness={0.6} roughness={0.35} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

// ---------------- ribbon bow ----------------
function ribbon(points, width, flat, segs = 60) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  const pts = curve.getSpacedPoints(segs)
  const pos = [], idx = [], side = new THREE.Vector3(), tan = new THREE.Vector3()
  pts.forEach((p, i) => {
    curve.getTangentAt(i / segs, tan)
    if (flat) side.set(-tan.y, tan.x, 0).normalize().multiplyScalar(width / 2)
    else side.set(0, 0, width / 2)
    pos.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z)
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
function Bow(props) {
  const geos = useMemo(() => {
    const loop = (s) => ribbon([[0, 0, 0], [s * 0.05, 0.05, 0.01], [s * 0.13, 0.075, 0.02], [s * 0.18, 0.02, 0], [s * 0.15, -0.04, -0.01], [s * 0.07, -0.035, 0], [0, -0.005, 0]], 0.05, false)
    const tail = (s) => ribbon([[0, -0.01, 0.01], [s * 0.03, -0.08, 0.02], [s * 0.05, -0.16, 0.005], [s * 0.09, -0.26, 0.02]], 0.045, true, 30)
    return [loop(1), loop(-1), tail(1), tail(-1)]
  }, [])
  return (
    <group {...props}>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} castShadow>
          <meshPhysicalMaterial color="#c0202b" roughness={0.35} sheen={1} sheenColor="#ff6a6a" sheenRoughness={0.4} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh castShadow scale={[1, 0.8, 0.7]}>
        <sphereGeometry args={[0.032, 24, 16]} />
        <meshPhysicalMaterial color="#b01c27" roughness={0.35} sheen={1} sheenColor="#ff6a6a" />
      </mesh>
    </group>
  )
}

// ---------------- the tree ----------------
const TREE_H = 3.3
function Tree(props) {
  const { gl } = useThree()
  const branches = useRef(), bulbs = useRef()
  const tex = useMemo(() => branchTexture(gl, { snow: 0.12, seed: 5 }), [gl])
  const geo = useMemo(branchGeometry, [])
  const { mats, baubles, lights } = useMemo(() => {
    const rnd = seeded(21)
    const { mats, tips } = firLayout({ height: TREE_H, radius: 1.2, levels: 36, density: 13, rnd })
    const pick = (n, lo, hi) => {
      const pool = tips.filter((t) => t.rel > lo && t.rel < hi)
      return Array.from({ length: n }, () => pool[Math.floor(rnd() * pool.length)].p)
    }
    const palette = ['#a8141e', '#c9962f', '#a8141e', '#e9e3d6', '#7d1018', '#c9962f']
    const baubles = pick(60, 0.04, 0.9).map((p, i) => ({ p: [p.x, p.y - 0.06, p.z], s: 0.045 + rnd() * 0.03, c: palette[i % palette.length] }))
    const lights = pick(130, 0.02, 0.97).map((p) => [p.x * 0.97, p.y + 0.02, p.z * 0.97])
    return { mats, baubles, lights }
  }, [])
  const tint = useMemo(() => new THREE.Color(), [])
  useLayoutEffect(() => {
    const rnd = seeded(4)
    mats.forEach((m, i) => {
      branches.current.setMatrixAt(i, m)
      branches.current.setColorAt(i, tint.setHSL(0.36 + rnd() * 0.04, 0.35, 0.7 + rnd() * 0.3))
    })
    branches.current.instanceMatrix.needsUpdate = true
    branches.current.instanceColor.needsUpdate = true
    const o = new THREE.Object3D()
    lights.forEach((p, i) => { o.position.set(...p); o.updateMatrix(); bulbs.current.setMatrixAt(i, o.matrix) })
    bulbs.current.instanceMatrix.needsUpdate = true
  }, [mats, lights, tint])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    for (let i = 0; i < lights.length; i++) {
      const k = reduced ? 1 : 0.6 + 0.4 * Math.sin(t * 1.6 + i * 2.39)
      bulbs.current.setColorAt(i, tint.setRGB(6 * k, 3.6 * k, 1.4 * k))
    }
    bulbs.current.instanceColor.needsUpdate = true
  })

  const star = useMemo(() => {
    const s = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.065 : 0.16, a = (i / 10) * Math.PI * 2 + Math.PI / 2
      i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 })
    g.center()
    return g
  }, [])

  return (
    <group {...props}>
      <mesh position={[0, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.12, 0.6, 16]} />
        <meshStandardMaterial color="#3f2a1c" roughness={0.95} />
      </mesh>
      <mesh position={[0, TREE_H * 0.47, 0]}>
        <coneGeometry args={[0.62, TREE_H * 0.86, 24]} />
        <meshStandardMaterial color="#0c2216" roughness={1} />
      </mesh>
      <instancedMesh ref={branches} args={[geo, null, mats.length]} castShadow receiveShadow>
        <meshStandardMaterial map={tex} alphaTest={0.45} side={THREE.DoubleSide} roughness={0.8} />
      </instancedMesh>
      {baubles.map((b, i) => (
        <group key={i} position={b.p}>
          <mesh castShadow>
            <sphereGeometry args={[b.s, 32, 24]} />
            <meshPhysicalMaterial color={b.c} metalness={0.7} roughness={0.12} clearcoat={1} clearcoatRoughness={0.05} envMapIntensity={1.6} />
          </mesh>
          <mesh position={[0, b.s * 0.98, 0]}>
            <cylinderGeometry args={[b.s * 0.25, b.s * 0.25, b.s * 0.3, 12]} />
            <meshStandardMaterial color="#c9a04a" metalness={0.9} roughness={0.3} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={bulbs} args={[null, null, lights.length]}>
        <sphereGeometry args={[0.016, 10, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <mesh geometry={star} position={[0, TREE_H + 0.1, 0]}>
        <meshBasicMaterial color={[6, 4.2, 1.6]} toneMapped={false} />
      </mesh>
      <pointLight position={[0.4, 1.4, 1.1]} color="#ffb565" intensity={6} distance={5} decay={2} />
      <SnowPile position={[0, -0.02, 0]} scale={[1.6, 0.14, 1.6]} />
    </group>
  )
}

function SnowPile(props) {
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i)
      const n = 1 + Math.sin(x * 7 + z * 3) * 0.06 + Math.sin(z * 11 - x * 5) * 0.04
      p.setXYZ(i, x * n, y * n, z * n)
    }
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <mesh geometry={geo} receiveShadow {...props}>
      <meshStandardMaterial color="#e8eef7" roughness={0.9} />
    </mesh>
  )
}

// pine boughs tucked around the mailbox post, like the reference
function Boughs({ count = 18, ...props }) {
  const { gl } = useThree()
  const ref = useRef()
  const tex = useMemo(() => branchTexture(gl, { snow: 0.45, seed: 9 }), [gl])
  const geo = useMemo(branchGeometry, [])
  useLayoutEffect(() => {
    const rnd = seeded(33), o = new THREE.Object3D(), c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rnd() * 0.3
      o.position.set(Math.cos(a) * 0.04, 0.01 + rnd() * 0.08, Math.sin(a) * 0.04)
      o.rotation.set(0.1 + rnd() * 0.35, -a - Math.PI / 2, (rnd() - 0.5) * 0.8, 'YXZ')
      const L = 0.22 + rnd() * 0.2
      o.scale.set(0.3 + L * 0.3, 1, L)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
      ref.current.setColorAt(i, c.setHSL(0.36, 0.3, 0.75 + rnd() * 0.25))
    }
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.instanceColor.needsUpdate = true
  }, [count])
  return (
    <group {...props}>
      <instancedMesh ref={ref} args={[geo, null, count]} castShadow receiveShadow>
        <meshStandardMaterial map={tex} alphaTest={0.45} side={THREE.DoubleSide} roughness={0.85} />
      </instancedMesh>
      <SnowPile scale={[0.3, 0.07, 0.3]} />
    </group>
  )
}

// ---------------- ground ----------------
function Ground() {
  const { gl } = useThree()
  const { geo, bump } = useMemo(() => {
    const g = new THREE.PlaneGeometry(60, 60, 200, 200)
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i)
      p.setY(i, Math.sin(x * 0.9) * Math.cos(z * 0.7) * 0.06 + Math.sin(x * 2.3 + z * 1.7) * 0.025
        + Math.sin(x * 0.35 + 1) * Math.sin(z * 0.4) * 0.18 * Math.min(1, Math.max(0, -z - 2) / 4))
    }
    g.computeVertexNormals()
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const x = c.getContext('2d'), img = x.createImageData(256, 256), rnd = seeded(2)
    for (let i = 0; i < img.data.length; i += 4) { const v = 170 + rnd() * 85; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255 }
    x.putImageData(img, 0, 0)
    const bump = new THREE.CanvasTexture(c)
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping
    bump.repeat.set(90, 90)
    bump.anisotropy = gl.capabilities.getMaxAnisotropy()
    return { geo: g, bump }
  }, [gl])
  return (
    <mesh geometry={geo} position={[0, GROUND, 0]} receiveShadow>
      <meshStandardMaterial color="#e3eaf4" roughness={0.82} bumpMap={bump} bumpScale={0.4} />
    </mesh>
  )
}

// glints in the snow that catch the light as you look around
function Sparkle({ count = 700 }) {
  const { geo, col } = useMemo(() => {
    const rnd = seeded(8), pos = new Float32Array(count * 3), col = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd() - 0.5) * 12
      pos[i * 3 + 2] = -9 + rnd() * 11
      pos[i * 3 + 1] = GROUND + 0.03 + Math.sin(pos[i * 3] * 0.9) * Math.cos(pos[i * 3 + 2] * 0.7) * 0.06
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return { geo: g, col }
  }, [count])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    for (let i = 0; i < count; i++) {
      const k = Math.max(0, Math.sin(t * (0.6 + (i % 7) * 0.13) + i * 12.9898))
      const v = reduced ? 1.2 : Math.pow(k, 12) * 4
      col[i * 3] = v; col[i * 3 + 1] = v; col[i * 3 + 2] = v * 1.1
    }
    geo.attributes.color.needsUpdate = true
  })
  return (
    <points geometry={geo}>
      <pointsMaterial size={0.018} vertexColors toneMapped={false} transparent depthWrite={false} />
    </points>
  )
}

// ---------------- background ----------------
function Forest() {
  const { gl } = useThree()
  const ref = useRef()
  const tex = useMemo(() => branchTexture(gl, { snow: 0.5, seed: 14 }), [gl])
  const geo = useMemo(branchGeometry, [])
  const mats = useMemo(() => {
    const rnd = seeded(51), all = []
    for (let i = 0; i < 18; i++) {
      const x = -13 + i * 1.5 + (rnd() - 0.5) * 1.2, z = -8 - rnd() * 5
      if (x > -2.4 && x < 1.2 && z > -13) continue // room for the cottage
      const h = 2.4 + rnd() * 2.2
      const base = new THREE.Matrix4().makeTranslation(x, GROUND, z)
      firLayout({ height: h, radius: h * 0.32, levels: 16, density: 9, cross: false, rnd }).mats.forEach((m) => all.push(base.clone().multiply(m)))
    }
    return all
  }, [])
  useLayoutEffect(() => {
    const c = new THREE.Color('#7f9a8a')
    mats.forEach((m, i) => { ref.current.setMatrixAt(i, m); ref.current.setColorAt(i, c) })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.instanceColor.needsUpdate = true
  }, [mats])
  return (
    <instancedMesh ref={ref} args={[geo, null, mats.length]}>
      <meshStandardMaterial map={tex} alphaTest={0.45} side={THREE.DoubleSide} roughness={0.9} />
    </instancedMesh>
  )
}

function Cottage(props) {
  const win = <meshBasicMaterial color={[4.2, 2.5, 1.1]} toneMapped={false} />
  const wood = <meshStandardMaterial color="#4e3322" roughness={0.9} />
  const snow = <meshStandardMaterial color="#e9eef6" roughness={0.9} />
  return (
    <group {...props}>
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow><boxGeometry args={[1.6, 1, 1.2]} />{wood}</mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0, 1.27, s * 0.33]} rotation={[s * 0.85, 0, 0]}><boxGeometry args={[1.8, 0.06, 0.92]} /><meshStandardMaterial color="#3a2a22" roughness={0.9} /></mesh>
          <mesh position={[0, 1.31, s * 0.31]} rotation={[s * 0.85, 0, 0]}><boxGeometry args={[1.82, 0.07, 0.9]} />{snow}</mesh>
        </group>
      ))}
      <mesh position={[0.5, 1.5, -0.2]}><boxGeometry args={[0.2, 0.5, 0.2]} /><meshStandardMaterial color="#5a4036" roughness={0.9} /></mesh>
      {[-0.45, 0.45].map((x) => <mesh key={x} position={[x, 0.55, 0.605]}><planeGeometry args={[0.28, 0.3]} />{win}</mesh>)}
      <mesh position={[0, 0.3, 0.605]}><planeGeometry args={[0.26, 0.6]} /><meshStandardMaterial color="#2c1d14" /></mesh>
      <mesh position={[0, 0.66, 0.61]}><circleGeometry args={[0.08, 20]} /><meshStandardMaterial color="#244a2e" roughness={0.8} /></mesh>
      <pointLight position={[0, 0.6, 1.2]} color="#ffb060" intensity={3} distance={4} decay={2} />
    </group>
  )
}

function Snow({ count = 1100 }) {
  const { geo, speed } = useMemo(() => {
    const rnd = seeded(77), pos = new Float32Array(count * 3), speed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd() - 0.5) * 12
      pos[i * 3 + 1] = GROUND + rnd() * 5
      pos[i * 3 + 2] = -9 + rnd() * 11.5
      speed[i] = 0.15 + rnd() * 0.3
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return { geo: g, speed }
  }, [count])
  const sprite = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g; x.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }, [])
  useFrame(({ clock }, dt) => {
    if (reduced) return
    const p = geo.attributes.position.array, t = clock.elapsedTime
    for (let i = 0; i < count; i++) {
      p[i * 3 + 1] -= speed[i] * dt
      p[i * 3] += Math.sin(t * 0.6 + i) * 0.08 * dt
      if (p[i * 3 + 1] < GROUND) p[i * 3 + 1] += 5
    }
    geo.attributes.position.needsUpdate = true
  })
  return (
    <points geometry={geo}>
      <pointsMaterial map={sprite} size={0.032} transparent depthWrite={false} opacity={0.85} color="#ffffff" />
    </points>
  )
}

export default function World({ ctrl }) {
  const { size } = useThree()
  const s = THREE.MathUtils.clamp(size.width / size.height / 1.5, 0.5, 1)
  return (
    <>
      <color attach="background" args={['#0d1730']} />
      <fog attach="fog" args={['#0d1730', 8, 22]} />
      <mesh position={[-4.5, 4.6, -15]}>
        <sphereGeometry args={[0.55, 32, 16]} />
        <meshBasicMaterial color={[2.2, 2.2, 2.0]} toneMapped={false} fog={false} />
      </mesh>
      <Ground />
      <Sparkle />
      <Forest />
      <Cottage position={[-0.6, GROUND, -11]} rotation={[0, 0.25, 0]} />
      <Tree position={[-2.3 * s, GROUND, -3.0]} />
      <Mailbox ctrl={ctrl} position={[1.95 * s, GROUND, -1.6]} rotation={[0, -0.75, 0]} />
      <Snow />
    </>
  )
}
