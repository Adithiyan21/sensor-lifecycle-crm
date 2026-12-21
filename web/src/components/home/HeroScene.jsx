import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Line, PerspectiveCamera, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { StudioLights } from '../three/Studio.jsx'
import { Car, CAR_URL, withDraco } from '../explorer/vehicles.jsx'
import { easeOutBack, clamp01 } from '../explorer/context.js'

// Only the hero model is preloaded; everything else 3D loads on demand.
useGLTF.preload(CAR_URL, false, true, withDraco)

const BLUE = '#1769e0'
// p = hotspot (car-local), q = label anchor; car faces -Z, ~4.2 m long
const HOTSPOTS = [
  { code: 'CS100', label: 'Parking', p: [0, 2.45, 0.3], q: [0.2, 3.25, 0.4] },
  { code: 'MS100', label: 'Motion', p: [-1.15, 1.45, -2.2], q: [-2.2, 2.25, -2.7] },
  { code: 'DS100', label: 'Door', p: [1.05, 1.15, -0.25], q: [2.3, 1.75, -0.2] },
  { code: 'GL100', label: 'Gas leak', p: [-0.95, 0.5, 1.95], q: [-2.1, 1.1, 2.6] },
]
const START = 0.9 // s before the first hotspot
const STEP = 0.55 // s between hotspots

function Hotspot({ h, index, appearRef }) {
  const dot = useRef()
  const halo = useRef()
  const haloMat = useRef()
  const line = useRef()
  useFrame((state) => {
    const a = clamp01((appearRef.current - (START + index * STEP)) / 0.5)
    const s = Math.max(0.0001, easeOutBack(a))
    const t = state.clock.elapsedTime
    dot.current.scale.setScalar(s * (1 + 0.15 * Math.sin(t * 3 + index)))
    const ring = (t * 0.7 + index * 0.25) % 1
    halo.current.scale.setScalar(s * (1 + ring * 2.2))
    haloMat.current.opacity = a * (1 - ring) * 0.45
    if (line.current) line.current.material.opacity = a
  })
  return (
    <>
      <mesh ref={dot} position={h.p}>
        <sphereGeometry args={[0.09, 24, 24]} />
        <meshStandardMaterial color={BLUE} emissive={BLUE} emissiveIntensity={1.2} toneMapped={false} />
      </mesh>
      <mesh ref={halo} position={h.p}>
        <sphereGeometry args={[0.09, 16, 16]} />
        <meshBasicMaterial ref={haloMat} color={BLUE} transparent opacity={0} depthWrite={false} />
      </mesh>
      <Line ref={line} points={[h.p, h.q]} color={BLUE} lineWidth={1.4} dashed dashSize={0.09} gapSize={0.07} transparent opacity={0} />
    </>
  )
}

function Rig({ labelRefs }) {
  const turn = useRef()
  const appear = useRef(0)
  const { camera, size } = useThree()
  const v = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, dt) => {
    appear.current += Math.min(dt, 0.1)
    turn.current.rotation.y += dt * 0.12
    turn.current.updateMatrixWorld()
    HOTSPOTS.forEach((h, i) => {
      const el = labelRefs.current[h.code]
      if (!el) return
      v.set(...h.q).applyMatrix4(turn.current.matrixWorld).project(camera)
      const x = THREE.MathUtils.clamp((v.x * 0.5 + 0.5) * size.width, 50, size.width - 50)
      const y = THREE.MathUtils.clamp((-v.y * 0.5 + 0.5) * size.height, 18, size.height - 18)
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
      el.style.opacity = String(clamp01((appear.current - (START + i * STEP) - 0.25) / 0.4))
    })
  })

  return (
    <>
      <PerspectiveCamera makeDefault position={[7.6, 4.1, 8.6]} fov={30} onUpdate={(c) => c.lookAt(0, 1.05, 0)} />
      <group ref={turn} rotation={[0, -0.6, 0]}>
        <Car headlights={false} />
        {HOTSPOTS.map((h, i) => (
          <Hotspot key={h.code} h={h} index={i} appearRef={appear} />
        ))}
      </group>
      <ContactShadows position={[0, 0.001, 0]} scale={14} resolution={512} blur={2.2} far={3} opacity={0.42} color="#0b2545" />
    </>
  )
}

export default function HeroScene() {
  const labelRefs = useRef({})
  const wrap = useRef(null)
  const [onScreen, setOnScreen] = useState(true)
  // stop rendering once the hero scrolls away
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting))
    io.observe(wrap.current)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={wrap} className="relative h-full w-full">
      <Canvas dpr={[1, 1.5]} gl={{ antialias: true, alpha: true }} frameloop={onScreen ? 'always' : 'never'} aria-hidden="true">
        <StudioLights />
        <Rig labelRefs={labelRefs} />
      </Canvas>
      {HOTSPOTS.map((h) => (
        <div
          key={h.code}
          ref={(el) => (labelRefs.current[h.code] = el)}
          className="pointer-events-none absolute left-0 top-0 opacity-0 will-change-transform"
          aria-hidden="true"
        >
          <span className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-navy shadow-md">
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-primary align-middle" />
            {h.code}
            <span className="ml-1 font-normal text-body">· {h.label}</span>
          </span>
        </div>
      ))}
    </div>
  )
}
