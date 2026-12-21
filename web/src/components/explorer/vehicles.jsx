import { Suspense, forwardRef, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { DimMaterial } from './materials.jsx'
import { ExplorerContext } from './context.js'
import { DRACOLoader } from 'three-stdlib' // same loader drei uses internally
import { publicUrl } from '../../lib/base.js'
import carGlbInline from '../../assets/models/car.glb?inline'

// Draco decoder is self-hosted in public/draco/ (copied from three/examples) — no CDN at runtime.
// The pure-JS decoder is used because the Salesforce site does not serve .wasm files.
export const DRACO_PATH = publicUrl('/draco/')
let dracoLoader = null
/** extendLoader for useGLTF: attach the shared JS Draco decoder. Pass `false` as useGLTF's draco arg. */
export function withDraco(loader) {
  if (!dracoLoader) {
    dracoLoader = new DRACOLoader()
    dracoLoader.setDecoderPath(DRACO_PATH)
    dracoLoader.setDecoderConfig({ type: 'js' })
  }
  loader.setDRACOLoader(dracoLoader)
}

// The hero car ships inside the JS bundle (the Salesforce site does not serve .glb files) and is
// exposed to the loader as an in-memory blob: URL.
function dataUriToBlobUrl(dataUri) {
  const [head, b64] = dataUri.split(',')
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  return URL.createObjectURL(new Blob([bytes], { type: head.slice(5).split(';')[0] || 'model/gltf-binary' }))
}
export const CAR_URL = dataUriToBlobUrl(carGlbInline)
const BIKE_URL = publicUrl('/models/bike.glb')
const WHEEL_RE = /^wheel-(front|back)-(left|right)/i

/** True only if the URL is a real binary file (Vite's SPA fallback returns index.html for missing files). */
async function assetExists(url) {
  if (url.startsWith('blob:')) return true
  try {
    const r = await fetch(url, { method: 'HEAD' })
    const type = r.headers.get('content-type') || ''
    return r.ok && !type.includes('text/html')
  } catch {
    return false
  }
}

function useAsset(url) {
  const [exists, setExists] = useState(null)
  useEffect(() => {
    let live = true
    assetExists(url).then((ok) => live && setExists(ok))
    return () => {
      live = false
    }
  }, [url])
  return exists
}

/**
 * Loads a GLB with its own (realistic) materials, scales it to `length`, sits it on the ground and
 * faces it -Z. Wheel nodes named wheel-front-left etc. (Kenney convention) are exposed via wheelsRef.
 * Inside the explorer it fades with the rest of the scene when a sensor is selected.
 */
export function GlbVehicle({ url, length, facesPlusZ, wheelsRef, castShadow = true, paint }) {
  const { scene } = useGLTF(url, false, true, withDraco)
  const dimRef = useContext(ExplorerContext)?.dimRef
  const model = useMemo(() => {
    const root = scene.clone(true)
    const materials = []
    const wheels = []
    const inWheel = (o) => {
      for (let p = o; p; p = p.parent) if (WHEEL_RE.test(p.name)) return true
      return false
    }
    root.traverse((o) => {
      if (WHEEL_RE.test(o.name)) wheels.push(o)
      if (o.isMesh) {
        o.material = o.material.clone()
        o.material.envMapIntensity = 1.1
        // optional body paint: tints the model's own texture (windows/lights keep their shading), wheels untouched
        if (paint && !inWheel(o)) {
          o.material.color = new THREE.Color(paint)
          o.material.metalness = 0.35
          o.material.roughness = 0.3
          o.material.envMapIntensity = 1.4
        }
        o.castShadow = castShadow
        materials.push(o.material)
      }
    })
    const pivot = new THREE.Group()
    pivot.add(root)
    if (facesPlusZ) root.rotation.y = Math.PI
    const box = new THREE.Box3().setFromObject(pivot)
    const size = box.getSize(new THREE.Vector3())
    pivot.scale.setScalar(length / Math.max(size.z, size.x, 0.001))
    const box2 = new THREE.Box3().setFromObject(pivot)
    const c = box2.getCenter(new THREE.Vector3())
    pivot.position.set(-c.x, -box2.min.y, -c.z)
    // rotating the model 180° flips each wheel's local X, so the spin direction flips too
    pivot.userData = { materials, wheels, spinSign: facesPlusZ ? -1 : 1 }
    return pivot
  }, [scene, length, facesPlusZ, castShadow, paint])

  useEffect(() => {
    if (wheelsRef) wheelsRef.current = { children: model.userData.wheels, sign: model.userData.spinSign }
    return () => {
      if (wheelsRef) wheelsRef.current = null
    }
  }, [model, wheelsRef])

  useEffect(
    () => () => {
      model.userData.materials.forEach((m) => m.dispose())
      // keep the hero car cached; other models are freed when their scene unmounts
      if (url !== CAR_URL) useGLTF.clear(url)
    },
    [model, url],
  )

  useFrame(() => {
    if (!dimRef) return
    const f = 1 - 0.8 * dimRef.current
    for (const m of model.userData.materials) {
      m.transparent = f < 0.999
      m.opacity = f
    }
  })

  return <primitive object={model} />
}

function Headlights() {
  const left = useRef()
  const right = useRef()
  const target = useRef()
  useEffect(() => {
    left.current.target = target.current
    right.current.target = target.current
  }, [])
  return (
    <>
      <object3D ref={target} position={[0, 0, -9]} />
      {[-0.6, 0.6].map((x, i) => (
        <group key={x}>
          <mesh position={[x, 0.78, -2.1]}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <DimMaterial glow color="#fff7d6" emissiveIntensity={5} />
          </mesh>
          <spotLight
            ref={i === 0 ? left : right}
            position={[x, 0.78, -2.15]}
            angle={0.45}
            penumbra={0.6}
            intensity={14}
            distance={12}
            color="#fff3c4"
          />
        </group>
      ))}
    </>
  )
}

function ProceduralCar({ wheelsRef }) {
  return (
    <group>
      <RoundedBox args={[1.8, 0.62, 4.2]} radius={0.18} smoothness={4} position={[0, 0.62, 0]}>
        <DimMaterial variant="plastic" color="#f1f5f9" />
      </RoundedBox>
      <RoundedBox args={[1.55, 0.52, 2.1]} radius={0.2} smoothness={4} position={[0, 1.18, 0.25]}>
        <DimMaterial variant="glass" color="#cfe2fb" />
      </RoundedBox>
      <group ref={wheelsRef}>
        {[
          [-0.86, -1.35],
          [0.86, -1.35],
          [-0.86, 1.35],
          [0.86, 1.35],
        ].map(([x, z]) => (
          <group key={`${x}${z}`} position={[x, 0.34, z]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.34, 0.34, 0.24, 24]} />
              <DimMaterial variant="rubber" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/** Car facing -Z: the Kenney SUV (public/models/car.glb) when present, else a procedural body. */
export const Car = forwardRef(function Car({ wheelsRef, headlights = true, paint }, ref) {
  const hasGlb = useAsset(CAR_URL)
  return (
    <group ref={ref}>
      {hasGlb ? (
        <Suspense fallback={null}>
          {/* Kenney Car Kit models face +Z */}
          <GlbVehicle url={CAR_URL} length={4.2} facesPlusZ wheelsRef={wheelsRef} paint={paint} />
        </Suspense>
      ) : (
        hasGlb === false && <ProceduralCar wheelsRef={wheelsRef} />
      )}
      {headlights && <Headlights />}
    </group>
  )
})

function ProceduralBike({ wheelsRef }) {
  return (
    <group>
      <group ref={wheelsRef}>
        {[-0.68, 0.68].map((z) => (
          <group key={z} position={[0, 0.34, z]}>
            <mesh rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.28, 0.07, 14, 36]} />
              <DimMaterial variant="rubber" />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.18, 0.18, 0.04, 24]} />
              <DimMaterial variant="metal" />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.05, 0.05, 0.16, 12]} />
              <DimMaterial variant="metal" color="#94a3b8" />
            </mesh>
          </group>
        ))}
      </group>
      {/* frame + forks */}
      <mesh position={[0, 0.62, 0]} rotation={[0.35, 0, 0]}>
        <boxGeometry args={[0.08, 0.08, 1.2]} />
        <DimMaterial variant="metal" color="#0b2545" />
      </mesh>
      {[-0.07, 0.07].map((x) => (
        <mesh key={x} position={[x, 0.6, -0.6]} rotation={[-0.35, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.62, 12]} />
          <DimMaterial variant="metal" />
        </mesh>
      ))}
      {/* engine block */}
      <RoundedBox args={[0.3, 0.3, 0.45]} radius={0.06} position={[0, 0.45, 0.05]}>
        <DimMaterial variant="metal" color="#cbd5e1" />
      </RoundedBox>
      {/* exhaust */}
      <mesh position={[0.2, 0.32, 0.45]} rotation={[Math.PI / 2 - 0.1, 0, 0]}>
        <cylinderGeometry args={[0.045, 0.05, 0.7, 16]} />
        <DimMaterial variant="metal" />
      </mesh>
      {/* tank (painted brand blue) */}
      <RoundedBox args={[0.36, 0.24, 0.6]} radius={0.1} smoothness={5} position={[0, 0.86, -0.18]}>
        <DimMaterial variant="plastic" color="#1769e0" />
      </RoundedBox>
      {/* seat */}
      <RoundedBox args={[0.3, 0.09, 0.62]} radius={0.04} position={[0, 0.84, 0.42]}>
        <DimMaterial variant="rubber" color="#111827" />
      </RoundedBox>
      {/* handlebar + mirrors */}
      <mesh position={[0, 1.02, -0.6]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.02, 0.72, 12]} />
        <DimMaterial variant="metal" />
      </mesh>
      {/* headlight + tail light */}
      <mesh position={[0, 0.9, -0.74]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.06, 24]} />
        <DimMaterial glow color="#fff7d6" emissiveIntensity={4} />
      </mesh>
      <mesh position={[0, 0.78, 0.76]}>
        <boxGeometry args={[0.14, 0.05, 0.03]} />
        <DimMaterial glow color="#ef4444" emissiveIntensity={2} />
      </mesh>
    </group>
  )
}

/** Motorbike facing -Z. Uses /models/bike.glb when present. */
export const Bike = forwardRef(function Bike({ wheelsRef }, ref) {
  const hasGlb = useAsset(BIKE_URL)
  return (
    <group ref={ref}>
      {hasGlb ? (
        <Suspense fallback={null}>
          <GlbVehicle url={BIKE_URL} length={2.0} wheelsRef={wheelsRef} />
        </Suspense>
      ) : (
        hasGlb === false && <ProceduralBike wheelsRef={wheelsRef} />
      )}
    </group>
  )
})
