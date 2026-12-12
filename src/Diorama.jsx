import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { createDiorama } from './paper/diorama'
import { createMailroom } from './paper/mailroom'

const still = typeof matchMedia !== 'undefined' && (matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).get('parallax') === 'off')

// The paper-cut theatre behind the card: plain DOM under the transparent canvas. The village and
// the post office are two sets on the same stage; both sit behind the one theatre frame.
export default function Diorama({ ctrl }) {
  const ref = useRef()
  useEffect(() => {
    const root = ref.current
    const d = createDiorama(root, { parallax: !still })
    ctrl.diorama = d
    ctrl.scene = d
    const m = createMailroom(root, { onAction: (...a) => ctrl.onRoomAction?.(...a) })
    root.insertBefore(m.el, d.theatreEl)
    const veil = document.createElement('div')
    veil.className = 'scene-veil'
    root.insertBefore(veil, d.theatreEl)
    ctrl.mailroom = m
    ctrl.veil = veil
    // every visit opens in the post office; the village waits behind its door
    d.setShown(false)
    ctrl.scene = m
    ctrl.away = true
    m.setSlot('postbox')
    m.start()
    return () => { m.destroy(); d.destroy(); ctrl.diorama = null; ctrl.mailroom = null; ctrl.scene = null }
  }, [ctrl])
  return <div ref={ref} />
}

// Inside the canvas, standing in for the 3D mailbox: eases the paper door and flag, and aims
// the posting flight at the paper mail slot (far enough back that the shrunken card fits it).
const SLOT_DIST = 8.2
export function PaperMailbox({ ctrl }) {
  const { camera, size } = useThree()
  const dir = useMemo(() => new THREE.Vector3(), [])
  useLayoutEffect(() => {
    ctrl.slot = new THREE.Vector3()
    ctrl.slotOut = new THREE.Vector3()
    ctrl.slotQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2, -0.7, 0.15))
  }, [ctrl])
  const euler = useMemo(() => new THREE.Euler(), [])
  useFrame((_, dt) => {
    ctrl.door += (ctrl.doorTo - ctrl.door) * (1 - Math.exp(-dt * 7))
    ctrl.flag += (ctrl.flagTo - ctrl.flag) * (1 - Math.exp(-dt * 5))
    const d = ctrl.scene || ctrl.diorama
    if (!d) return
    // the post office's slots face you; the village mailbox's door is turned to the side
    if (d.slotEuler) ctrl.slotQuat.setFromEuler(euler.set(...d.slotEuler()))
    else ctrl.slotQuat.setFromEuler(euler.set(-0.2, -0.7, 0.15))
    d.setDoor(ctrl.door)
    d.setFlag(ctrl.flag)
    const [sx, sy] = d.mailboxSlot()
    dir.set((sx / size.width) * 2 - 1, -(sy / size.height) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize()
    ctrl.slot.copy(camera.position).addScaledVector(dir, SLOT_DIST)
    ctrl.slotOut.copy(camera.position).addScaledVector(dir, SLOT_DIST - 2)
    ctrl.slotOut.y += 0.3
  })
  return null
}
