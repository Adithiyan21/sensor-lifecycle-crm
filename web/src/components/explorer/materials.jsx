import { forwardRef, useContext, useImperativeHandle, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ExplorerContext } from './context.js'

/**
 * Shared material. Inside the explorer it fades to 20% when another sensor is selected;
 * outside (hero, product cards) it is a plain material.
 *
 * variant:
 *   plastic – glossy white housing (clearcoat)      metal – brushed metal
 *   rubber  – dark matte                             glass – clear lens / dome
 * ghost:  translucent cutaway walls
 * glow:   emissive, not tone-mapped — the only things bright enough to bloom (hotspots, LEDs)
 * exempt: stays at full strength while dimming (the selected sensor)
 */
export const DimMaterial = forwardRef(function DimMaterial(
  { opacity = 1, exempt = false, ghost = false, glow = false, variant, color, ...rest },
  forwarded,
) {
  const ref = useRef()
  useImperativeHandle(forwarded, () => ref.current)
  const dimRef = useContext(ExplorerContext)?.dimRef
  const dims = !!dimRef

  useFrame(() => {
    const m = ref.current
    if (!m || !dimRef) return
    const f = exempt ? 1 : 1 - 0.8 * dimRef.current
    m.opacity = opacity * f
  })

  const t = dims || opacity < 1 // only transparent when it can fade

  if (ghost) {
    return (
      <meshPhysicalMaterial
        ref={ref}
        color={color ?? '#cfe2fb'}
        transparent
        opacity={opacity}
        roughness={0.3}
        metalness={0}
        clearcoat={0.3}
        envMapIntensity={0.5}
        depthWrite={false}
        side={THREE.DoubleSide}
        {...rest}
      />
    )
  }
  if (glow) {
    return (
      <meshStandardMaterial
        ref={ref}
        color={color}
        emissive={color}
        emissiveIntensity={4}
        toneMapped={false}
        transparent={t}
        opacity={opacity}
        {...rest}
      />
    )
  }
  switch (variant) {
    case 'plastic':
      return (
        <meshPhysicalMaterial
          ref={ref}
          color={color ?? '#f8fafc'}
          roughness={0.32}
          clearcoat={1}
          clearcoatRoughness={0.08}
          envMapIntensity={1}
          transparent={t}
          opacity={opacity}
          {...rest}
        />
      )
    case 'metal':
      return (
        <meshPhysicalMaterial
          ref={ref}
          color={color ?? '#c3cad4'}
          metalness={1}
          roughness={0.32}
          envMapIntensity={1.2}
          transparent={t}
          opacity={opacity}
          {...rest}
        />
      )
    case 'rubber':
      return <meshStandardMaterial ref={ref} color={color ?? '#1f2937'} roughness={0.85} transparent={t} opacity={opacity} {...rest} />
    case 'glass':
      return (
        <meshPhysicalMaterial
          ref={ref}
          color={color ?? '#eef4ff'}
          roughness={0.12}
          transmission={0}
          clearcoat={1}
          transparent
          opacity={opacity * 0.85}
          {...rest}
        />
      )
    default:
      return <meshStandardMaterial ref={ref} color={color ?? '#ffffff'} transparent={t} opacity={opacity} roughness={0.6} {...rest} />
  }
})
