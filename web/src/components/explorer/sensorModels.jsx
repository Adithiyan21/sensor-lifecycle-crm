import { RoundedBox } from '@react-three/drei'
import { DimMaterial } from './materials.jsx'

// Procedural, realistic-looking bodies for every sensor family (original six + level, car, bike, food, lab). Sensing face points along local +Y.
// Glossy white plastic housings (clearcoat), brushed-metal parts and a glowing status LED.
// Slightly oversized vs. real life so they read clearly on screen.

const LED = '#22c55e'

function AdditionalSensorBody({ type, shell, dark, metal, led, blueGlass }) {
  switch (type) {
    case 'level-float':
      return <group><mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.018, 0.018, 0.42, 16]} />{metal}</mesh><mesh position={[0, -0.02, 0]}><torusGeometry args={[0.12, 0.035, 12, 32]} />{shell}</mesh><RoundedBox args={[0.28, 0.06, 0.28]} radius={0.03} position={[0, 0.43, 0]}>{shell}</RoundedBox><mesh position={[0.1, 0.465, 0.1]}><sphereGeometry args={[0.014, 10, 10]} />{led}</mesh></group>
    case 'level-ultrasonic':
      return <group><mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.14, 0.16, 0.25, 32]} />{shell}</mesh><mesh position={[0, 0.26, 0]}><cylinderGeometry args={[0.105, 0.105, 0.035, 32]} />{dark}</mesh><mesh position={[0, 0.29, 0]}><torusGeometry args={[0.14, 0.009, 8, 32]} />{metal}</mesh><mesh position={[0.1, 0.19, 0.1]}><sphereGeometry args={[0.014, 10, 10]} />{led}</mesh></group>
    case 'level-radar':
      return <group><mesh position={[0, -0.02, 0]}><cylinderGeometry args={[0.07, 0.07, 0.17, 20]} />{metal}</mesh><mesh position={[0, 0.13, 0]}><cylinderGeometry args={[0.18, 0.1, 0.06, 32]} />{metal}</mesh><mesh position={[0, 0.25, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.14, 0.22, 32, 1, true]} />{shell}</mesh><mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.022, 12, 12]} />{led}</mesh></group>
    case 'car-oxygen':
      return <group><mesh position={[0, -0.14, 0]}><cylinderGeometry args={[0.024, 0.024, 0.32, 16]} />{metal}</mesh><mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.085, 0.07, 0.12, 6]} />{metal}</mesh><RoundedBox args={[0.18, 0.13, 0.18]} radius={0.035} position={[0, 0.15, 0]}>{shell}</RoundedBox><mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.025, 0.025, 0.1, 12]} />{dark}</mesh></group>
    case 'car-abs':
      return <group><RoundedBox args={[0.2, 0.13, 0.2]} radius={0.035} position={[0, 0.13, 0]}>{dark}</RoundedBox><mesh position={[0, -0.08, 0]}><cylinderGeometry args={[0.035, 0.035, 0.32, 16]} />{metal}</mesh><mesh position={[0, 0.23, 0]}><cylinderGeometry args={[0.045, 0.045, 0.08, 12]} />{shell}</mesh><mesh position={[0.07, 0.2, 0.07]}><sphereGeometry args={[0.014, 10, 10]} />{led}</mesh></group>
    case 'car-tpms':
      return <group><mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.026, 0.026, 0.32, 16]} />{metal}</mesh><RoundedBox args={[0.19, 0.13, 0.14]} radius={0.04} position={[0, 0.16, 0]}>{dark}</RoundedBox><mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.06, 0.06, 0.045, 24]} />{metal}</mesh><mesh position={[0.06, 0.21, 0.06]}><sphereGeometry args={[0.012, 10, 10]} />{led}</mesh></group>
    case 'car-airflow':
      return <group><mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.19, 0.19, 0.42, 32, 1, true]} />{dark}</mesh><mesh position={[0, 0.22, 0]}><torusGeometry args={[0.19, 0.025, 10, 32]} />{metal}</mesh><mesh position={[0, -0.22, 0]}><torusGeometry args={[0.19, 0.025, 10, 32]} />{metal}</mesh><RoundedBox args={[0.16, 0.1, 0.12]} radius={0.025} position={[0, 0, 0.18]}>{shell}</RoundedBox></group>
    case 'bike-throttle':
      return <group><RoundedBox args={[0.22, 0.16, 0.24]} radius={0.045} position={[0, 0.08, 0]}>{shell}</RoundedBox><mesh position={[0, 0.18, 0]}><torusGeometry args={[0.11, 0.025, 10, 32]} />{metal}</mesh><mesh position={[0.12, 0.12, 0]} rotation={[0, 0, -0.5]}><boxGeometry args={[0.18, 0.025, 0.025]} />{metal}</mesh><mesh position={[0.08, 0.15, 0.08]}><sphereGeometry args={[0.014, 10, 10]} />{led}</mesh></group>
    case 'bike-crankshaft':
      return <group><mesh position={[0, -0.06, 0]}><cylinderGeometry args={[0.035, 0.035, 0.25, 16]} />{metal}</mesh><RoundedBox args={[0.18, 0.13, 0.18]} radius={0.035} position={[0, 0.1, 0]}>{dark}</RoundedBox><mesh position={[0, 0.21, 0]}><cylinderGeometry args={[0.07, 0.07, 0.07, 16]} />{shell}</mesh><mesh position={[0.08, 0.14, 0.08]}><sphereGeometry args={[0.013, 10, 10]} />{led}</mesh></group>
    case 'bike-fuel':
      return <group><RoundedBox args={[0.25, 0.06, 0.25]} radius={0.03} position={[0, 0.28, 0]}>{metal}</RoundedBox><mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.025, 0.025, 0.28, 12]} />{metal}</mesh><mesh position={[0.08, -0.03, 0]}><sphereGeometry args={[0.075, 20, 16]} />{shell}</mesh><mesh position={[0.1, 0.32, 0.1]}><sphereGeometry args={[0.013, 10, 10]} />{led}</mesh></group>
    case 'bike-temperature':
      return <group><mesh position={[0, -0.13, 0]}><cylinderGeometry args={[0.02, 0.02, 0.36, 16]} />{metal}</mesh><mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.075, 0.07, 0.1, 8]} />{metal}</mesh><RoundedBox args={[0.18, 0.14, 0.18]} radius={0.035} position={[0, 0.2, 0]}>{shell}</RoundedBox><mesh position={[0.08, 0.25, 0.08]}><sphereGeometry args={[0.013, 10, 10]} />{led}</mesh></group>
    case 'food-ph':
    case 'lab-ph':
      return <group><mesh position={[0, -0.17, 0]}><cylinderGeometry args={[0.018, 0.025, 0.42, 16]} />{metal}</mesh><mesh position={[0, -0.39, 0]}><sphereGeometry args={[0.04, 16, 12]} />{type === 'food-ph' ? dark : shell}</mesh><RoundedBox args={[0.2, 0.16, 0.2]} radius={0.04} position={[0, 0.12, 0]}>{shell}</RoundedBox><mesh position={[0, 0.23, 0]}><cylinderGeometry args={[0.075, 0.075, 0.04, 24]} />{dark}</mesh><mesh position={[0.07, 0.19, 0.07]}><sphereGeometry args={[0.013, 10, 10]} />{led}</mesh></group>
    case 'food-conductivity':
      return <group><mesh position={[0, 0.16, 0]}><cylinderGeometry args={[0.15, 0.15, 0.08, 32]} />{metal}</mesh><mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.035, 0.035, 0.22, 16]} />{metal}</mesh>{[-0.07, 0.07].map((x) => <mesh key={x} position={[x, -0.14, 0]}><cylinderGeometry args={[0.018, 0.018, 0.16, 12]} />{dark}</mesh>)}<RoundedBox args={[0.2, 0.12, 0.2]} radius={0.03} position={[0, 0.28, 0]}>{shell}</RoundedBox></group>
    case 'food-brix':
      return <group><RoundedBox args={[0.24, 0.17, 0.24]} radius={0.04} position={[0, 0.18, 0]}>{shell}</RoundedBox><mesh position={[0, 0.29, 0]}><cylinderGeometry args={[0.09, 0.09, 0.05, 24]} />{metal}</mesh><mesh position={[0, -0.02, 0]}><cylinderGeometry args={[0.07, 0.09, 0.23, 20]} />{metal}</mesh><mesh position={[0, -0.15, 0]}><sphereGeometry args={[0.055, 16, 12]} />{blueGlass}</mesh></group>
    case 'food-flow':
      return <group><mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.17, 0.17, 0.46, 32, 1, true]} />{metal}</mesh><mesh position={[0, 0.22, 0]}><torusGeometry args={[0.17, 0.035, 10, 32]} />{shell}</mesh><mesh position={[0, -0.22, 0]}><torusGeometry args={[0.17, 0.035, 10, 32]} />{shell}</mesh><RoundedBox args={[0.16, 0.12, 0.14]} radius={0.025} position={[0, 0.19, 0.1]}>{shell}</RoundedBox><mesh position={[0.08, 0.24, 0.16]}><sphereGeometry args={[0.014, 10, 10]} />{led}</mesh></group>
    case 'lab-oxygen':
      return <group><RoundedBox args={[0.18, 0.13, 0.18]} radius={0.035} position={[0, 0.2, 0]}>{shell}</RoundedBox><mesh position={[0, -0.08, 0]}><cylinderGeometry args={[0.025, 0.035, 0.42, 16]} />{metal}</mesh><mesh position={[0, -0.32, 0]}><cylinderGeometry args={[0.055, 0.055, 0.08, 24]} />{dark}</mesh><mesh position={[0.07, 0.25, 0.07]}><sphereGeometry args={[0.012, 10, 10]} />{led}</mesh></group>
    case 'lab-turbidity':
      return <group><mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.12, 0.12, 0.32, 24]} />{shell}</mesh><mesh position={[0, 0.08, 0.125]}><boxGeometry args={[0.09, 0.09, 0.012]} />{blueGlass}</mesh><mesh position={[0, 0.08, -0.125]}><boxGeometry args={[0.09, 0.09, 0.012]} />{dark}</mesh><mesh position={[0, 0.28, 0]}><cylinderGeometry args={[0.07, 0.07, 0.08, 20]} />{metal}</mesh></group>
    case 'lab-conductivity':
      return <group><RoundedBox args={[0.2, 0.14, 0.2]} radius={0.035} position={[0, 0.23, 0]}>{shell}</RoundedBox><mesh position={[0, -0.04, 0]}><cylinderGeometry args={[0.028, 0.028, 0.4, 16]} />{metal}</mesh>{[-0.13, -0.03, 0.07, 0.17].map((y) => <mesh key={y} position={[0, y, 0]}><torusGeometry args={[0.038, 0.009, 8, 20]} />{dark}</mesh>)}<mesh position={[0.08, 0.28, 0.08]}><sphereGeometry args={[0.013, 10, 10]} />{led}</mesh></group>
    default:
      return null
  }
}

export function SensorBody({ type, exempt }) {
  const shell = <DimMaterial variant="plastic" exempt={exempt} />
  const dark = <DimMaterial variant="rubber" exempt={exempt} />
  const metal = <DimMaterial variant="metal" exempt={exempt} />
  const led = <DimMaterial glow color={LED} exempt={exempt} emissiveIntensity={3} />
  const blueGlass = <DimMaterial color="#60a5fa" transparent opacity={0.75} exempt={exempt} />

  switch (type) {
    case 'parking': // CS100 ultrasonic: housing with two transducer "eyes"
      return (
        <group>
          <RoundedBox args={[0.42, 0.12, 0.24]} radius={0.045} smoothness={4} position={[0, 0.06, 0]}>{shell}</RoundedBox>
          {[-0.1, 0.1].map((x) => (
            <group key={x} position={[x, 0.125, 0]}>
              <mesh>
                <cylinderGeometry args={[0.058, 0.058, 0.02, 32]} />
                {metal}
              </mesh>
              <mesh position={[0, 0.011, 0]}>
                <cylinderGeometry args={[0.044, 0.044, 0.004, 32]} />
                {dark}
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.123, 0.095]}>
            <sphereGeometry args={[0.012, 12, 12]} />
            {led}
          </mesh>
        </group>
      )
    case 'motion': // MS100 PIR: base with a faceted lens dome
      return (
        <group>
          <RoundedBox args={[0.26, 0.1, 0.26]} radius={0.035} smoothness={4} position={[0, 0.05, 0]}>{shell}</RoundedBox>
          <mesh position={[0, 0.1, 0]}>
            <sphereGeometry args={[0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <DimMaterial variant="glass" exempt={exempt} flatShading />
          </mesh>
          {/* bezel ring lying flat around the base of the dome */}
          <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.1, 0.008, 8, 32]} />
            {metal}
          </mesh>
          <mesh position={[0.09, 0.105, 0.09]}>
            <sphereGeometry args={[0.012, 10, 10]} />
            {led}
          </mesh>
        </group>
      )
    case 'door': // DS100: reed switch + magnet pair
      return (
        <group>
          <RoundedBox args={[0.2, 0.08, 0.32]} radius={0.028} smoothness={4} position={[0, 0.04, -0.1]}>{shell}</RoundedBox>
          <RoundedBox args={[0.14, 0.07, 0.2]} radius={0.028} smoothness={4} position={[0, 0.035, 0.2]}>{shell}</RoundedBox>
          {[-0.2, 0.0].map((z) => (
            <mesh key={z} position={[0, 0.082, z]}>
              <cylinderGeometry args={[0.012, 0.012, 0.006, 16]} />
              {metal}
            </mesh>
          ))}
          <mesh position={[0, 0.085, -0.12]}>
            <sphereGeometry args={[0.014, 10, 10]} />
            {led}
          </mesh>
        </group>
      )
    case 'gas': // GL100: round detector with grille slots
      return (
        <group>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.19, 0.2, 0.1, 48]} />
            {shell}
          </mesh>
          <mesh position={[0, 0.101, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 0.004, 40]} />
            {metal}
          </mesh>
          {[-0.06, -0.03, 0, 0.03, 0.06].map((x) => (
            <mesh key={x} position={[x, 0.104, 0]}>
              <boxGeometry args={[0.014, 0.006, 0.13 - Math.abs(x) * 0.9]} />
              {dark}
            </mesh>
          ))}
          <mesh position={[0.14, 0.1, -0.06]}>
            <sphereGeometry args={[0.014, 10, 10]} />
            {led}
          </mesh>
        </group>
      )
    case 'temp': // TS200: wall unit with display and metal probe
      return (
        <group>
          <RoundedBox args={[0.26, 0.08, 0.34]} radius={0.032} smoothness={4} position={[0, 0.04, 0]}>{shell}</RoundedBox>
          <mesh position={[0, 0.082, -0.05]}>
            <boxGeometry args={[0.18, 0.004, 0.12]} />
            <DimMaterial color="#0b2545" exempt={exempt} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.085, -0.05]}>
            <boxGeometry args={[0.1, 0.002, 0.04]} />
            <DimMaterial glow color="#60a5fa" exempt={exempt} emissiveIntensity={1.6} />
          </mesh>
          <mesh position={[0, 0.085, 0.1]}>
            <sphereGeometry args={[0.013, 10, 10]} />
            {led}
          </mesh>
          <mesh position={[0, 0.04, 0.27]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.2, 16]} />
            {metal}
          </mesh>
        </group>
      )
    case 'pressure': // PS300: gauge head on a brushed-metal stem
      return (
        <group>
          <mesh position={[0, -0.06, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.14, 16]} />
            {metal}
          </mesh>
          <mesh position={[0, -0.09, 0]}>
            <cylinderGeometry args={[0.045, 0.045, 0.04, 6]} />
            {metal}
          </mesh>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 0.08, 48]} />
            {metal}
          </mesh>
          <mesh position={[0, 0.091, 0]}>
            <cylinderGeometry args={[0.15, 0.15, 0.004, 48]} />
            {shell}
          </mesh>
          <mesh position={[0.04, 0.096, -0.03]} rotation={[0, Math.PI / 4, 0]}>
            <boxGeometry args={[0.012, 0.004, 0.11]} />
            {dark}
          </mesh>
          <mesh position={[0, 0.095, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.008, 16]} />
            {dark}
          </mesh>
          <mesh position={[0.1, 0.095, 0.06]}>
            <sphereGeometry args={[0.012, 10, 10]} />
            {led}
          </mesh>
        </group>
      )
    default:
      return <AdditionalSensorBody type={type} shell={shell} dark={dark} metal={metal} led={led} blueGlass={blueGlass} />
  }
}

/** The bracket the sensor sits in — stays put when the view is exploded. */
export function MountPlate({ exempt }) {
  return (
    <mesh position={[0, 0.012, 0]}>
      <boxGeometry args={[0.36, 0.024, 0.36]} />
      <DimMaterial variant="metal" color="#94a3b8" exempt={exempt} />
    </mesh>
  )
}
