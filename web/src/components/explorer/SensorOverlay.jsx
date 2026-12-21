import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { sensorPosition } from './SensorRig.jsx'
import { useLiveStatus } from './useLiveStatus.js'

/*
 * Labels and the live status chip are plain DOM (no nested React roots inside the canvas).
 * <SensorOverlay> renders them; <OverlayProjector> (inside the Canvas) positions them every frame,
 * keeps them inside the canvas and pushes overlapping ones apart.
 */

function StatusChip({ product, sensorId }) {
  const status = useLiveStatus(product, sensorId, true)
  if (!status) return null
  return (
    <div className="whitespace-nowrap rounded-full border border-line bg-white px-3 py-1 text-[11px] font-medium text-navy shadow-md">
      <span className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-500 align-middle" />
      {status.health} · {status.reading} · Expires in {status.expiresInDays} days
    </div>
  )
}

export function SensorOverlay({ sensors, selectedId, phase, products, overlayRef }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {sensors.map((s) => (
        <div
          key={s.id}
          ref={(el) => {
            if (el) overlayRef.current[s.id] = el
            else delete overlayRef.current[s.id]
          }}
          className="absolute left-0 top-0 will-change-transform"
          style={{ visibility: 'hidden' }}
        >
          <div data-role="box" className="absolute left-0 top-0 flex flex-col items-center gap-1">
            {s.id === selectedId && phase === 'explore' && <StatusChip product={products[s.code]} sensorId={s.id} />}
            <div
              data-role="label"
              className="whitespace-nowrap rounded-full border border-line bg-white px-2.5 py-0.5 text-[11px] font-semibold text-navy shadow-sm transition-opacity duration-200"
              style={{ opacity: 0 }}
            >
              <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-primary align-middle" />
              {products[s.code]?.code} · {products[s.code]?.family}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

const PAD = 8
const GAP = 4

export function OverlayProjector({ sensors, overlayRef, spreadRef, dimRef, selectedId, phase }) {
  const { camera, size } = useThree()
  const v = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    const spread = spreadRef.current
    const placed = []
    // project every sensor, then resolve overlaps from top to bottom
    const items = []
    for (const s of sensors) {
      const el = overlayRef.current[s.id]
      if (!el) continue
      sensorPosition(s, spread, v)
      v.y += 0.35
      v.project(camera)
      const label = el.querySelector('[data-role="label"]')
      const box = el.querySelector('[data-role="box"]')
      const isSel = s.id === selectedId
      const labelOn = spread > 0.15
      const hidden = phase !== 'explore' || v.z > 1 || (!labelOn && !isSel)
      label.style.opacity = labelOn ? (isSel || dimRef.current < 0.5 ? '1' : '0.3') : isSel ? '1' : '0'
      if (hidden) {
        el.style.visibility = 'hidden'
        continue
      }
      items.push({
        el,
        w: box.offsetWidth,
        h: box.offsetHeight,
        x: (v.x * 0.5 + 0.5) * size.width,
        y: (-v.y * 0.5 + 0.5) * size.height, // anchor: bottom-centre of the box
        sel: isSel,
      })
    }
    // the selected one keeps its spot; others make room
    items.sort((a, b) => (b.sel - a.sel) || a.y - b.y)
    for (const it of items) {
      let left = THREE.MathUtils.clamp(it.x - it.w / 2, PAD, size.width - it.w - PAD)
      let top = THREE.MathUtils.clamp(it.y - it.h - 10, PAD, size.height - it.h - PAD)
      for (let guard = 0; guard < 8; guard++) {
        const hit = placed.find((p) => left < p.left + p.w + GAP && left + it.w + GAP > p.left && top < p.top + p.h + GAP && top + it.h + GAP > p.top)
        if (!hit) break
        // move below the one we hit; if that leaves the canvas, move above it
        top = hit.top + hit.h + GAP
        if (top + it.h > size.height - PAD) top = Math.max(PAD, hit.top - it.h - GAP)
      }
      placed.push({ left, top, w: it.w, h: it.h })
      it.el.style.visibility = 'visible'
      it.el.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
    }
  })
  return null
}
