import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { useExplorer } from './context.js'
import { DimMaterial } from './materials.jsx'
import { SensorBody, MountPlate } from './sensorModels.jsx'

const UP = new THREE.Vector3(0, 1, 0)

/** World position of a sensor for a given spread (0 = mounted, 1 = fully exploded). */
export function sensorPosition(s, spread, out = new THREE.Vector3()) {
  const [dx, dy, dz] = s.dir
  const len = Math.hypot(dx, dy, dz) || 1
  const k = (spread * (s.lift ?? 1)) / len
  return out.set(s.mount[0] + dx * k, s.mount[1] + dy * k, s.mount[2] + dz * k)
}

function ScanCone({ target, color }) {
  const aim = useRef()
  const sweep = useRef()
  const mat = useRef()
  const targetVec = useMemo(() => new THREE.Vector3(...target), [target])
  const { dimRef } = useExplorer()

  useFrame((state) => {
    if (!aim.current) return
    aim.current.lookAt(targetVec)
    sweep.current.rotation.y = Math.sin(state.clock.elapsedTime * 1.4) * 0.35
    mat.current.opacity = (0.1 + 0.05 * Math.sin(state.clock.elapsedTime * 3)) * (1 - 0.8 * dimRef.current)
  })

  const len = 3.2
  return (
    <group ref={aim}>
      <group ref={sweep}>
        <mesh position={[0, 0, len / 2]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <coneGeometry args={[1.1, len, 32, 1, true]} />
          <meshBasicMaterial
            ref={mat}
            color={color}
            transparent
            opacity={0.12}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
    </group>
  )
}

export default function SensorRig({ s }) {
  const { spreadRef, dimRef, selectedId, select, phase, colors } = useExplorer()
  const color = colors[s.code]
  const isSel = selectedId === s.id

  const group = useRef()
  const hot = useRef()
  const halo = useRef()
  const haloMat = useRef()
  const line = useRef()
  const appear = useRef(0)

  const mount = useMemo(() => new THREE.Vector3(...s.mount), [s.mount])
  const quat = useMemo(
    () => new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...s.dir).normalize()),
    [s.dir],
  )
  const pos = useMemo(() => new THREE.Vector3(), [])
  const phaseOffset = useMemo(() => s.mount[0] * 1.7 + s.mount[2], [s.mount])

  useFrame((state, dt) => {
    const goal = phase === 'explore' ? 1 : 0
    appear.current += (goal - appear.current) * Math.min(1, dt * 6)
    const a = appear.current
    const spread = spreadRef.current

    sensorPosition(s, spread, pos)
    group.current.position.copy(pos)
    group.current.scale.setScalar(Math.max(a, 0.0001))

    const t = state.clock.elapsedTime
    // when zoomed in on this sensor, shrink the dot so it doesn't cover the device
    hot.current.scale.setScalar((1 + 0.25 * Math.sin(t * 4 + phaseOffset)) * (isSel ? 0.5 : 1))
    const ring = (t * 0.8 + phaseOffset) % 1
    halo.current.scale.setScalar(1 + ring * 2.4)
    haloMat.current.opacity = isSel ? 0 : (1 - ring) * 0.55 * (1 - 0.8 * dimRef.current) * a

    const showLeader = spread > 0.03 && a > 0.5
    line.current.visible = showLeader
    if (showLeader) {
      line.current.geometry.setPositions([mount.x, mount.y, mount.z, pos.x, pos.y, pos.z])
      line.current.computeLineDistances() // needed for dashes
    }
  })

  const onClick = (e) => {
    e.stopPropagation()
    select(s.id)
  }
  const over = (e) => {
    e.stopPropagation()
    document.body.style.cursor = 'pointer'
  }
  const out = () => {
    document.body.style.cursor = ''
  }

  return (
    <>
      {/* Bracket stays on the wall/ceiling */}
      <group position={mount} quaternion={quat}>
        <MountPlate exempt={isSel} />
      </group>

      <Line
        ref={line}
        points={[[0, 0, 0], [0, 0, 0]]}
        color={color}
        lineWidth={1.5}
        dashed
        dashSize={0.08}
        gapSize={0.06}
        transparent
        opacity={0.9}
      />

      <group ref={group}>
        <group quaternion={quat} onClick={onClick} onPointerOver={over} onPointerOut={out}>
          <group position={[0, 0.03, 0]}>
            <SensorBody type={s.type} exempt={isSel} />
          </group>
          {/* Hotspot + pulsing halo */}
          <mesh ref={hot} position={[0, 0.3, 0]}>
            <sphereGeometry args={[0.065, 20, 20]} />
            <DimMaterial glow color={color} exempt={isSel} />
          </mesh>
          <mesh ref={halo} position={[0, 0.3, 0]} raycast={() => null}>
            <sphereGeometry args={[0.065, 16, 16]} />
            <meshBasicMaterial ref={haloMat} color={color} transparent opacity={0.5} depthWrite={false} toneMapped={false} />
          </mesh>
          {/* bigger invisible hit target so small sensors are easy to tap */}
          <mesh position={[0, 0.15, 0]} visible={false}>
            <sphereGeometry args={[0.32, 8, 8]} />
          </mesh>
        </group>

        {s.cone && <ScanCone target={s.coneTarget} color={color} />}
      </group>
    </>
  )
}
