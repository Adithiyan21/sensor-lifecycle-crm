import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { createContext, useContext } from 'react'
import { Edges, RoundedBox } from '@react-three/drei'
import { useExplorer, easeOutCubic, easeInOutCubic, easeOutBack, segment } from './context.js'
import { DimMaterial } from './materials.jsx'
import { Car, Bike } from './vehicles.jsx'
import SensorRig from './SensorRig.jsx'
import { SCENES } from './sceneConfig.js'

// light studio palette
const WALL = '#2f78e6' // saturated blue glass
const CONCRETE = '#a9c8ee' // sky-blue floor (contrast for white/blue models)
const LINE = '#1769e0' // brand-blue lane markings
const NAVY = '#0b2545'
// building walls get navy outlines (clean cutaway drawing look)
const EdgesCtx = createContext(false)

/** Runs an intro timeline (seconds) only while the section is on screen, then switches to explorer mode. */
function useIntro(duration, onProgress) {
  const { inViewRef, setPhase } = useExplorer()
  const t = useRef(0)
  const done = useRef(false)
  useFrame((_, dt) => {
    // real time (capped only for tab-switch / background hiccups) so the intro length doesn't depend on fps
    if (inViewRef.current && t.current < duration) t.current = Math.min(duration, t.current + Math.min(dt, 0.25))
    onProgress(t.current / duration, dt)
    if (t.current >= duration && !done.current) {
      done.current = true
      setPhase('explore')
    }
  })
}

function Box({ args, position, rotation, ghost, color, opacity, ...rest }) {
  const edges = useContext(EdgesCtx) && ghost
  return (
    <mesh position={position} rotation={rotation}>
      <boxGeometry args={args} />
      <DimMaterial
        ghost={ghost}
        color={color ?? (ghost ? WALL : CONCRETE)}
        opacity={opacity ?? (ghost ? 0.14 : 1)}
        {...rest}
      />
      {edges && <Edges color={NAVY} threshold={20} transparent opacity={0.55} />}
    </mesh>
  )
}

/** Status LED that switches colour (occupied = red, free = green). */
function StatusLed({ position, occupiedRef, size = 0.06 }) {
  const mat = useRef()
  useFrame(() => {
    if (!mat.current) return
    const c = occupiedRef.current ? '#ef4444' : '#22c55e'
    mat.current.color.set(c)
    mat.current.emissive.set(c)
  })
  return (
    <mesh position={position}>
      <sphereGeometry args={[size, 16, 16]} />
      <DimMaterial ref={mat} glow color="#22c55e" emissiveIntensity={5} />
    </mesh>
  )
}

function Sensors({ sceneId }) {
  return SCENES[sceneId].sensors.map((s) => <SensorRig key={s.id} s={s} />)
}

/* ───────────────────────── 1. Car parking ───────────────────────── */

const RAMP_START = 4
const RAMP_END = 8.5
const STREET_Y = 0.9
const RAMP_PITCH = -Math.atan(STREET_Y / (RAMP_END - RAMP_START))
const rampY = (z) => (z <= RAMP_START ? 0 : z >= RAMP_END ? STREET_Y : ((z - RAMP_START) / (RAMP_END - RAMP_START)) * STREET_Y)

export function ParkingScene() {
  const car = useRef()
  const wheels = useRef()
  const lastZ = useRef(14)
  const occupied = useRef(false)

  useIntro(3.6, (p, dt) => {
    if (!car.current) return
    const z = 14 + (0 - 14) * easeOutCubic(p)
    const onRamp = z > RAMP_START && z < RAMP_END
    car.current.position.set(0, rampY(z), z)
    car.current.rotation.x += ((onRamp ? RAMP_PITCH : 0) - car.current.rotation.x) * Math.min(1, dt * 10)
    const dz = lastZ.current - z
    lastZ.current = z
    wheels.current?.children.forEach((w) => (w.rotation.x -= (dz / 0.34) * (wheels.current.sign ?? 1)))
    occupied.current = p > 0.97
  })

  const rampLen = Math.hypot(RAMP_END - RAMP_START, STREET_Y)

  return (
    <group>
      {/* basement floor, ramp, street */}
      <Box args={[8, 0.1, 8]} position={[0, -0.05, 0]} color={CONCRETE} />
      <Box
        args={[5, 0.1, rampLen]}
        position={[0, STREET_Y / 2 - 0.05, (RAMP_START + RAMP_END) / 2]}
        rotation={[RAMP_PITCH, 0, 0]}
        color="#8fb5e8"
      />
      <Box args={[8, 0.1, 5.5]} position={[0, STREET_Y - 0.05, RAMP_END + 2.75]} color="#8fb5e8" />

      {/* bay markings */}
      {[-1.4, 1.4].map((x) => (
        <Box key={x} args={[0.08, 0.01, 5.2]} position={[x, 0.006, 0]} color={LINE} />
      ))}
      <Box args={[2.88, 0.01, 0.08]} position={[0, 0.006, -2.6]} color={LINE} />
      {[-3.6, 3.6].map((x) => (
        <Box key={x} args={[0.08, 0.01, 5.2]} position={[x, 0.006, 0]} color={LINE} />
      ))}

      {/* basement shell */}
      <Box ghost opacity={0.16} args={[8, 3.2, 0.1]} position={[0, 1.6, -4.05]} />
      <Box ghost opacity={0.12} args={[0.1, 3.2, 8]} position={[-4.05, 1.6, 0]} />
      <Box ghost opacity={0.12} args={[0.1, 3.2, 8]} position={[4.05, 1.6, 0]} />
      <Box ghost opacity={0.1} args={[8.2, 0.14, 8.1]} position={[0, 3.17, 0]} />
      {[-3.1, 3.1].map((x) => (
        <Box key={x} args={[0.4, 3.1, 0.4]} position={[x, 1.55, -1.2]} color="#e4eefb" />
      ))}

      {/* ramp side walls */}
      <Box ghost opacity={0.07} args={[0.1, 3, RAMP_END - RAMP_START]} position={[-2.55, 1.5, (RAMP_START + RAMP_END) / 2]} />
      <Box ghost opacity={0.07} args={[0.1, 3, RAMP_END - RAMP_START]} position={[2.55, 1.5, (RAMP_START + RAMP_END) / 2]} />

      {/* roller shutter gate (open) */}
      <group position={[0, STREET_Y, 9]}>
        <Box args={[0.2, 2.6, 0.25]} position={[-2.55, 1.3, 0]} color="#1769e0" metalness={0.3} />
        <Box args={[0.2, 2.6, 0.25]} position={[2.55, 1.3, 0]} color="#1769e0" metalness={0.3} />
        <mesh position={[0, 2.75, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.28, 0.28, 5.3, 24]} />
          <DimMaterial color="#1769e0" metalness={0.3} roughness={0.4} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <Box key={i} ghost opacity={0.3} args={[4.9, 0.12, 0.04]} position={[0, 2.38 - i * 0.14, 0.05]} />
        ))}
      </group>

      <StatusLed position={[0.45, 3.05, 0.2]} occupiedRef={occupied} />
      <Car ref={car} wheelsRef={wheels} paint="#3d8bff" />
      <Sensors sceneId="parking" />
    </group>
  )
}

/* ───────────────────────── 2. Bike gate ───────────────────────── */

export function BikeScene() {
  const bike = useRef()
  const wheels = useRef()
  const leaf = useRef()
  const lastZ = useRef(10)
  const occupied = useRef(false)

  useIntro(4.4, (p) => {
    if (!bike.current) return
    const open = segment(p, 0, 0.2) - segment(p, 0.85, 1)
    leaf.current.rotation.y = easeInOutCubic(Math.max(0, open)) * (Math.PI / 2)
    const z = 10 + (-1.3 - 10) * easeInOutCubic(segment(p, 0.12, 0.85))
    bike.current.position.set(0, 0, z)
    const dz = lastZ.current - z
    lastZ.current = z
    wheels.current?.children.forEach((w) => (w.rotation.x -= (dz / 0.34) * (wheels.current.sign ?? 1)))
    occupied.current = p > 0.84
  })

  return (
    <group>
      <Box args={[12, 0.1, 16]} position={[0, -0.05, 2]} color={CONCRETE} />

      {/* slots: ours in the middle, neighbours either side */}
      {[-1.3, 0, 1.3].map((x) => (
        <group key={x} position={[x, 0.006, -1.4]}>
          <Box args={[0.06, 0.01, 2.4]} position={[-0.6, 0, 0]} color={LINE} />
          <Box args={[0.06, 0.01, 2.4]} position={[0.6, 0, 0]} color={LINE} />
        </group>
      ))}
      <Box args={[0.12, 0.9, 0.12]} position={[0, 0.45, -2.86]} color="#64748b" metalness={0.5} />
      <StatusLed position={[0, 0.96, -2.86]} occupiedRef={occupied} size={0.05} />

      {/* boundary fence */}
      <Box ghost opacity={0.16} args={[3.2, 1.2, 0.06]} position={[-3.5, 0.6, 3]} />
      <Box ghost opacity={0.16} args={[3.2, 1.2, 0.06]} position={[3.5, 0.6, 3]} />
      <Box ghost opacity={0.1} args={[10, 1.2, 0.06]} position={[0, 0.6, -3.4]} />

      {/* gate pillars */}
      {[-1.75, 1.75].map((x) => (
        <RoundedBox key={x} args={[0.3, 1.9, 0.3]} radius={0.03} position={[x, 0.95, 3]}>
          <DimMaterial color="#1769e0" roughness={0.35} />
        </RoundedBox>
      ))}

      {/* gate leaf, hinged on the left pillar */}
      <group ref={leaf} position={[-1.6, 0, 3]}>
        {[0.2, 1.45].map((y) => (
          <Box key={y} args={[3.1, 0.07, 0.07]} position={[1.55, y, 0]} color="#0b2545" metalness={0.5} roughness={0.35} />
        ))}
        {Array.from({ length: 11 }, (_, i) => (
          <Box key={i} args={[0.035, 1.25, 0.035]} position={[0.1 + i * 0.29, 0.825, 0]} color="#0b2545" metalness={0.5} roughness={0.35} />
        ))}
      </group>

      <Bike ref={bike} wheelsRef={wheels} />
      <Sensors sceneId="bike" />
    </group>
  )
}

/* ───────────────────────── 3. Building ───────────────────────── */

const H = 2.6

function Floor({ index, floors, children }) {
  const g = useRef()
  floors.current[index] = g
  return (
    <group position={[0, index * H, 0]}>
      <group ref={g} scale={[1, 0.001, 1]}>
        {children}
      </group>
    </group>
  )
}

function Walls({ opacity = 0.14, skipLeft }) {
  return (
    <>
      <Box ghost opacity={opacity} args={[8, H, 0.08]} position={[0, H / 2, -3]} />
      {!skipLeft && <Box ghost opacity={opacity} args={[0.08, H, 6]} position={[-4, H / 2, 0]} />}
      <Box ghost opacity={opacity} args={[0.08, H, 6]} position={[4, H / 2, 0]} />
    </>
  )
}

function Slab({ solid }) {
  return solid ? (
    <Box args={[8.2, 0.12, 6.2]} position={[0, -0.06, 0]} color="#c4daf5" />
  ) : (
    <Box ghost opacity={0.45} args={[8.2, 0.12, 6.2]} position={[0, -0.06, 0]} color="#7fb0ee" />
  )
}

export function BuildingScene() {
  return (
    <EdgesCtx.Provider value>
      <Building />
    </EdgesCtx.Provider>
  )
}

function Building() {
  const floors = useRef([])

  useIntro(2.8, (p) => {
    const t = p * 2.8
    floors.current.forEach((ref, i) => {
      if (!ref?.current) return
      const k = segment(t, i * 0.55, i * 0.55 + 0.75)
      ref.current.scale.y = Math.max(0.001, easeOutBack(k) * (k > 0 ? 1 : 0))
    })
  })

  return (
    <group>
      <Box args={[24, 0.1, 24]} position={[0, -0.17, 0]} color="#b4cff0" />

      {/* Ground floor: entrance, corridor, pump room */}
      <Floor index={0} floors={floors}>
        <Slab solid />
        <Walls skipLeft />
        {/* left wall with the main door opening (z 0.5 â†’ 1.7) */}
        <Box ghost opacity={0.14} args={[0.08, H, 3.5]} position={[-4, H / 2, -1.25]} />
        <Box ghost opacity={0.14} args={[0.08, H, 1.3]} position={[-4, H / 2, 2.35]} />
        <Box ghost opacity={0.14} args={[0.08, H - 2.1, 1.2]} position={[-4, 2.1 + (H - 2.1) / 2, 1.1]} />
        <group position={[-4, 0, 0.5]} rotation={[0, -0.5, 0]}>
          <Box args={[0.05, 2.08, 1.18]} position={[0, 1.04, 0.59]} color="#a16207" opacity={0.85} />
        </group>
        {/* corridor runner */}
        <Box args={[5.6, 0.01, 1.2]} position={[-1, 0.006, 0.6]} color="#64748b" />
        {/* reception desk */}
        <RoundedBox args={[1.6, 1, 0.6]} radius={0.06} position={[-2.2, 0.5, -1.6]}>
          <DimMaterial color="#e2e8f0" />
        </RoundedBox>
        {/* pump room */}
        <Box ghost opacity={0.2} args={[0.08, H, 2.4]} position={[2, H / 2, -1.8]} />
        <mesh position={[3.0, 1.3, -2.78]}>
          <cylinderGeometry args={[0.08, 0.08, 2.4, 16]} />
          <DimMaterial color="#06b6d4" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[3.1, 0.35, -1.5]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.32, 0.32, 0.8, 24]} />
          <DimMaterial color="#0891b2" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[3.0, 0.35, -2.2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 1.2, 12]} />
          <DimMaterial color="#06b6d4" metalness={0.6} roughness={0.3} />
        </mesh>
      </Floor>

      {/* First floor: kitchen + cold room */}
      <Floor index={1} floors={floors}>
        <Slab />
        <Walls />
        <RoundedBox args={[3.2, 0.9, 0.6]} radius={0.04} position={[-2.1, 0.45, -2.6]}>
          <DimMaterial color="#cbd5e1" metalness={0.5} roughness={0.35} />
        </RoundedBox>
        {[-3.0, -2.4].map((x) => (
          <mesh key={x} position={[x, 0.92, -2.6]}>
            <cylinderGeometry args={[0.16, 0.16, 0.04, 20]} />
            <DimMaterial color="#1e293b" />
          </mesh>
        ))}
        <mesh position={[-3.7, 0.5, -2.55]}>
          <cylinderGeometry args={[0.18, 0.18, 1, 20]} />
          <DimMaterial color="#dc2626" roughness={0.5} />
        </mesh>
        {/* cold room box */}
        <Box ghost opacity={0.22} args={[2.5, 2.3, 0.06]} position={[2.65, 1.15, -0.9]} color="#bae6fd" />
        <Box ghost opacity={0.22} args={[0.06, 2.3, 2.05]} position={[1.4, 1.15, -1.92]} color="#bae6fd" />
        <Box ghost opacity={0.22} args={[2.5, 0.06, 2.05]} position={[2.65, 2.3, -1.92]} color="#bae6fd" />
        {[0.5, 1.1, 1.7].map((y) => (
          <Box key={y} args={[0.5, 0.04, 1.6]} position={[3.55, y, -1.95]} color="#94a3b8" metalness={0.6} />
        ))}
      </Floor>

      {/* Second floor: hotel rooms */}
      <Floor index={2} floors={floors}>
        <Slab />
        <Walls />
        <Box ghost opacity={0.16} args={[0.08, H, 3.2]} position={[0, H / 2, -1.4]} />
        {[-2, 2].map((x) => (
          <group key={x} position={[x, 0, -1.6]}>
            <RoundedBox args={[1.6, 0.45, 2]} radius={0.08} position={[0, 0.25, 0]}>
              <DimMaterial color="#e2e8f0" />
            </RoundedBox>
            <RoundedBox args={[1.6, 0.6, 0.12]} radius={0.04} position={[0, 0.55, -1.0]}>
              <DimMaterial color="#64748b" />
            </RoundedBox>
          </group>
        ))}
      </Floor>

      {/* Roof */}
      <Floor index={3} floors={floors}>
        <Box ghost opacity={0.5} args={[8.4, 0.16, 6.4]} position={[0, 0.02, 0]} color="#5f9cec" />
        <Box args={[1.2, 0.8, 1]} position={[2.6, 0.5, -1.8]} color="#64748b" />
      </Floor>

      <Sensors sceneId="building" />
    </group>
  )
}

export const SCENE_COMPONENTS = { parking: ParkingScene, bike: BikeScene, building: BuildingScene }
