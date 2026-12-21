import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, PerspectiveCamera, View } from '@react-three/drei'
import { StudioLights } from './Studio.jsx'
import { SensorBody } from '../explorer/sensorModels.jsx'

// Everything here is in the lazy 3D chunk. <ViewCanvas> is mounted once (App) and every
// <SensorView> card renders into it through drei's View — one WebGL context for all cards.

function Turntable({ children, speed = 0.6, angle = 0 }) {
  const g = useRef()
  useFrame((_, dt) => {
    g.current.rotation.y += dt * speed
  })
  return (
    <group ref={g} rotation={[0, angle, 0]}>
      {children}
    </group>
  )
}

/** The sensor, standing on its back so the sensing face looks at the camera, slowly turning. */
export function SensorStage({ type, speed, angle }) {
  const modelScale = type.includes('-') ? 0.72 : 1
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0.32, 1.15]} fov={30} onUpdate={(c) => c.lookAt(0, 0.02, 0)} />
      <StudioLights />
      <group position={[0, -0.02, 0]}>
        <Turntable speed={speed} angle={angle}>
          <group rotation={[Math.PI / 2.3, 0, 0]} position={[0, 0.05, 0]} scale={modelScale}>
            <SensorBody type={type} />
          </group>
        </Turntable>
      </group>
      <ContactShadows position={[0, -0.2, 0]} scale={1.6} blur={2.6} far={0.6} opacity={0.35} color="#0b2545" frames={1} />
    </>
  )
}

// How many card views are mounted — the shared canvas only renders while at least one is.
let activeViews = 0
const listeners = new Set()
const setActive = (d) => {
  activeViews += d
  listeners.forEach((l) => l(activeViews))
}

export function SensorView({ type, className = '' }) {
  useEffect(() => {
    setActive(1)
    return () => setActive(-1)
  }, [])
  return (
    <View className={className}>
      <SensorStage type={type} />
    </View>
  )
}

export default function ViewCanvas() {
  const [count, setCount] = useState(activeViews)
  useEffect(() => {
    listeners.add(setCount)
    return () => listeners.delete(setCount)
  }, [])
  return (
    <Canvas
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 30 }}
      frameloop="demand"
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      eventSource={document.getElementById('root')}
      eventPrefix="client"
    >
      <View.Port />
      <Driver running={count > 0} />
    </Canvas>
  )
}

/** Renders every frame while a card view is open; one last (empty) frame clears the canvas when none are. */
function Driver({ running }) {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    if (!running) {
      invalidate()
      return undefined
    }
    let raf = requestAnimationFrame(function loop() {
      invalidate()
      raf = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(raf)
  }, [running, invalidate])
  return null
}

/** Stand-alone small viewer (product modal) — its own canvas, only while the 3D toggle is on. */
export function ModelViewer({ type, still = false, angle = 0 }) {
  return (
    <Canvas dpr={still ? 2 : [1, 1.5]} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: still }} className="h-full w-full">
      <SensorStage type={type} speed={still ? 0 : 0.45} angle={angle} />
    </Canvas>
  )
}
