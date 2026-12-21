import { useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import { StudioLights } from '../three/Studio.jsx'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ExplorerContext, easeInOutCubic } from './context.js'
import { SCENE_COMPONENTS } from './scenes.jsx'
import { SCENES } from './sceneConfig.js'
import { OverlayProjector } from './SensorOverlay.jsx'

/** Smoothly animates the camera + orbit target. Exposes flyTo / zoom / home to the UI. */
function CameraRig({ apiRef, home, onZoom, onUserStart }) {
  const { camera, controls } = useThree()
  const tween = useRef(null)
  const lastZoom = useRef(1)
  const homeDist = useMemo(
    () => new THREE.Vector3(...home.position).distanceTo(new THREE.Vector3(...home.target)),
    [home],
  )

  const start = (pos, target, duration = 1.2) => {
    if (!controls) return
    tween.current = {
      fromPos: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPos: pos.clone(),
      toTarget: target.clone(),
      t: 0,
      duration,
    }
  }

  useImperativeHandle(apiRef, () => ({
    flyTo: (pos, target, d) => start(pos, target, d),
    home: (d = 1.2) => start(new THREE.Vector3(...home.position), new THREE.Vector3(...home.target), d),
    jumpHome: () => {
      tween.current = null
      camera.position.set(...home.position)
      controls?.target.set(...home.target)
      controls?.update()
    },
    zoom: (factor) => {
      if (!controls) return
      const target = controls.target.clone()
      const offset = camera.position.clone().sub(target).multiplyScalar(factor)
      const len = THREE.MathUtils.clamp(offset.length(), controls.minDistance, controls.maxDistance)
      start(target.clone().add(offset.setLength(len)), target, 0.5)
    },
    cancel: () => {
      tween.current = null
    },
  }))

  // jump to the scene's home view whenever the tab changes
  useEffect(() => {
    if (!controls) return
    camera.position.set(...home.position)
    controls.target.set(...home.target)
    controls.update()
  }, [home, controls, camera])

  useEffect(() => {
    if (!controls) return undefined
    const stop = () => {
      tween.current = null
      onUserStart()
    }
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls, onUserStart])

  useFrame((_, dt) => {
    if (!controls) return
    const tw = tween.current
    if (tw) {
      tw.t = Math.min(1, tw.t + dt / tw.duration)
      const k = easeInOutCubic(tw.t)
      camera.position.lerpVectors(tw.fromPos, tw.toPos, k)
      controls.target.lerpVectors(tw.fromTarget, tw.toTarget, k)
      controls.update()
      if (tw.t >= 1) tween.current = null
    }
    const z = homeDist / camera.position.distanceTo(controls.target)
    if (Math.abs(z - lastZoom.current) > 0.05) {
      lastZoom.current = z
      onZoom(Math.round(z * 10) / 10)
    }
  })
  return null
}

/** Eases the spread (exploded view) and dimming values every frame. */
function Animator({ spreadTarget, selectedId, spreadRef, dimRef }) {
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 5)
    spreadRef.current += (spreadTarget - spreadRef.current) * k
    dimRef.current += ((selectedId ? 1 : 0) - dimRef.current) * k
  })
  return null
}

/**
 * Mouse wheel scrolls the page; only Ctrl+wheel (and trackpad pinch, which browsers send as
 * Ctrl+wheel) zooms. Touch pinch still zooms through OrbitControls.
 */
function WheelGate() {
  const { controls, events } = useThree()
  useEffect(() => {
    const el = events.connected
    if (!el || !controls) return undefined
    const onWheel = (e) => {
      controls.enableZoom = e.ctrlKey // OrbitControls ignores the event (no preventDefault) → page scrolls
      setTimeout(() => {
        controls.enableZoom = true
      }, 0)
    }
    el.addEventListener('wheel', onWheel, { capture: true, passive: true })
    return () => el.removeEventListener('wheel', onWheel, { capture: true })
  }, [controls, events.connected])
  return null
}

export default function Stage({ ctx, tab, home, spreadTarget, autoRotate, visible, apiRef, overlayRef, onZoom, onUserStart, onDeselect }) {
  const SceneComponent = SCENE_COMPONENTS[tab]
  return (
    <Canvas
      dpr={[1, 1.5]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ position: home.position, fov: 40, near: 0.1, far: 120 }}
      frameloop={visible ? 'always' : 'never'}
      style={{ touchAction: 'none' }} // drag/pinch on the stage controls 3D; touches outside it scroll the page
      onPointerMissed={onDeselect}
    >
      <ExplorerContext.Provider value={ctx}>
        <color attach="background" args={['#d4e6fc']} />
        <fog attach="fog" args={['#d4e6fc', 30, 60]} />

        <StudioLights intensity={0.72} />

        <SceneComponent key={tab} />

        <ContactShadows position={[0, 0.002, 0]} scale={26} resolution={512} blur={2.4} far={5} opacity={0.4} color="#0b2545" />
        <WheelGate />

        <OrbitControls
          makeDefault
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minDistance={1.2}
          maxDistance={26}
          maxPolarAngle={Math.PI * 0.49}
          autoRotate={autoRotate}
          autoRotateSpeed={0.5}
        />
        <CameraRig apiRef={apiRef} home={home} onZoom={onZoom} onUserStart={onUserStart} />
        <Animator spreadTarget={spreadTarget} selectedId={ctx.selectedId} spreadRef={ctx.spreadRef} dimRef={ctx.dimRef} />
        <OverlayProjector
          sensors={SCENES[tab].sensors}
          overlayRef={overlayRef}
          spreadRef={ctx.spreadRef}
          dimRef={ctx.dimRef}
          selectedId={ctx.selectedId}
          phase={ctx.phase}
        />

        <EffectComposer multisampling={0} disableNormalPass>
          {/* threshold 1: only tone-mapping-free emissives (hotspots, LEDs, lamps) bloom */}
          <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.1} intensity={0.7} />
        </EffectComposer>
      </ExplorerContext.Provider>
    </Canvas>
  )
}
