import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Hand, Minus, Pause, Play, Plus, RotateCcw, Shrink } from 'lucide-react'
import * as THREE from 'three'
import products from '../../data/products.json'
import { SCENES } from './sceneConfig.js'
import { sensorPosition } from './SensorRig.jsx'
import Stage from './Stage.jsx'
import InfoPanel from './InfoPanel.jsx'
import SceneCards from './SceneCards.jsx'
import { SensorOverlay } from './SensorOverlay.jsx'

const PRODUCTS = Object.fromEntries(products.map((p) => [p.code, p]))
const BLUE = '#1769e0'
const COLORS = Object.fromEntries(products.map((p) => [p.code, BLUE])) // one primary blue for every hotspot
const TOUR_MS = 3000

export default function SensorExplorer({ inView, visible }) {
  const [tab, setTab] = useState('parking')
  const [phase, setPhase] = useState('intro')
  const [selectedId, setSelectedId] = useState(null)
  const [spread, setSpread] = useState(1)
  const [touched, setTouched] = useState(false)
  const [tour, setTour] = useState(false)
  const [zoom, setZoom] = useState(1)

  const spreadRef = useRef(1)
  const dimRef = useRef(0)
  const inViewRef = useRef(inView)
  const pendingAssemble = useRef(false)
  const apiRef = useRef(null)
  const overlayRef = useRef({})

  inViewRef.current = inView
  const scene = SCENES[tab]
  const sensors = scene.sensors
  const selected = sensors.find((s) => s.id === selectedId) ?? null

  // When the user picks a sensor, make sure the whole explorer (stage + "Sensors in this scene") is on screen.
  const gridRef = useRef(null)
  const bringIntoView = useCallback(() => {
    const el = gridRef.current
    if (!el || window.innerWidth < 1024) return // stacked layout on small screens: leave scrolling to the user
    const HEADER = 80 // sticky header (64px) + breathing room
    const r = el.getBoundingClientRect()
    if (r.top >= HEADER && r.bottom <= window.innerHeight) return
    const target = window.scrollY + r.top - HEADER
    if (window.__lenis) window.__lenis.scrollTo(target, { duration: 0.6 })
    else window.scrollTo({ top: target, behavior: 'smooth' })
  }, [])

  const select = useCallback((id) => {
    setTour(false)
    setTouched(true)
    setSelectedId(id)
    bringIntoView()
  }, [bringIntoView])

  const ctx = useMemo(
    () => ({ selectedId, select, phase, setPhase, spreadRef, dimRef, inViewRef, products: PRODUCTS, colors: COLORS }),
    [selectedId, select, phase],
  )

  // Switching scenes: reset everything and replay that scene's intro.
  const switchTab = (id) => {
    if (id === tab) return
    setTour(false)
    setSelectedId(null)
    setPhase('intro')
    setSpread(1)
    spreadRef.current = 1
    setTouched(false)
    setTab(id)
  }

  // Intro finished → sensors appear exploded, then auto-assemble once the section is in view.
  useEffect(() => {
    if (phase === 'explore') pendingAssemble.current = true
  }, [phase])
  useEffect(() => {
    if (phase === 'explore' && inView && pendingAssemble.current) {
      pendingAssemble.current = false
      const id = setTimeout(() => setSpread(0), 600)
      return () => clearTimeout(id)
    }
    return undefined
  }, [phase, inView])

  // Fly the camera to the selected sensor (per-sensor angle), or back home.
  useEffect(() => {
    const api = apiRef.current
    if (!api) return
    if (!selected) {
      api.home()
      return
    }
    const p = sensorPosition(selected, spread)
    api.flyTo(p.clone().add(new THREE.Vector3(...selected.view)), p, 1.3)
  }, [selected, spread])

  // Auto tour: visit each sensor for 3 s.
  useEffect(() => {
    if (!tour || phase !== 'explore') return undefined
    let i = Math.max(0, sensors.findIndex((s) => s.id === selectedId))
    if (!selectedId) setSelectedId(sensors[0].id)
    const id = setInterval(() => {
      i = (i + 1) % sensors.length
      setSelectedId(sensors[i].id)
    }, TOUR_MS)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour, phase, tab])

  const step = (dir) => {
    const i = sensors.findIndex((s) => s.id === selectedId)
    const next = i < 0 ? (dir > 0 ? 0 : sensors.length - 1) : (i + dir + sensors.length) % sensors.length
    select(sensors[next].id)
  }

  const resetView = () => {
    setTour(false)
    setSelectedId(null)
    apiRef.current?.home()
  }

  const onKeyDown = (e) => {
    if (phase !== 'explore') return
    const map = {
      ArrowRight: () => step(1),
      ArrowLeft: () => step(-1),
      ArrowUp: () => apiRef.current?.zoom(0.75),
      ArrowDown: () => apiRef.current?.zoom(1.33),
      Escape: resetView,
    }
    if (map[e.key]) {
      e.preventDefault()
      map[e.key]()
    }
  }

  const onUserStart = useCallback(() => {
    setTouched(true)
    setTour(false)
  }, [])

  const selectedProduct = selected ? PRODUCTS[selected.code] : null
  const exploring = phase === 'explore'

  return (
    <div>
      <SceneCards active={tab} onChange={switchTab} />

      {/* Height fits the screen below the sticky header (480–600px) so the sensor list is never cut off */}
      <div ref={gridRef} className="mt-5 grid scroll-mt-20 gap-5 lg:h-[clamp(480px,calc(100svh-6rem),600px)] lg:grid-cols-[1.65fr_1fr] lg:grid-rows-[minmax(0,1fr)]">
        {/* Stage — fixed height so nothing on the page moves when a sensor is selected */}
        <div
          tabIndex={0}
          onKeyDown={onKeyDown}
          aria-label={`3D explorer: ${scene.title}. Arrow keys switch sensors and zoom, Escape resets.`}
          className="relative h-[480px] overflow-hidden rounded-2xl border border-line bg-[#f7faff] shadow-[var(--shadow-card)] lg:h-full"
          style={{ overflowAnchor: 'none' }}
        >
          <Stage
            ctx={ctx}
            tab={tab}
            home={scene.camera}
            spreadTarget={spread}
            autoRotate={exploring && !touched && !selectedId && !tour}
            visible={visible}
            apiRef={apiRef}
            overlayRef={overlayRef}
            onZoom={setZoom}
            onUserStart={onUserStart}
            onDeselect={() => selectedId && resetView()}
          />
          <SensorOverlay sensors={sensors} selectedId={selectedId} phase={phase} products={PRODUCTS} overlayRef={overlayRef} />

          <AnimatePresence>
            {!selectedId && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-full border border-line bg-white/90 px-3 py-1.5 text-xs text-navy shadow-sm"
              >
                <Hand className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {exploring ? 'Drag to rotate · Ctrl + wheel or pinch to zoom' : 'Watch the intro…'}
              </motion.p>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {selectedProduct && (
              <motion.div
                key="callout"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute inset-x-3 top-4 flex justify-center"
                aria-live="polite"
              >
                <span className="rounded-full border border-line bg-white/95 px-4 py-1.5 text-sm font-semibold text-navy shadow-md">
                  <span className="mr-2 inline-block h-2 w-2 rounded-full bg-primary align-middle" />
                  {selectedProduct.name} · zoom {zoom.toFixed(1)}×
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white/90 p-2 shadow-sm backdrop-blur">
            <div className="flex gap-1">
              <IconBtn label="Zoom in" onClick={() => apiRef.current?.zoom(0.75)} disabled={!exploring}><Plus className="h-4 w-4" /></IconBtn>
              <IconBtn label="Zoom out" onClick={() => apiRef.current?.zoom(1.33)} disabled={!exploring}><Minus className="h-4 w-4" /></IconBtn>
              <IconBtn label="Reset view" onClick={resetView} disabled={!exploring}><RotateCcw className="h-4 w-4" /></IconBtn>
            </div>
            <label className="flex min-w-0 flex-1 items-center gap-2 text-xs font-medium text-navy">
              <span className="shrink-0">Spread</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={spread}
                disabled={!exploring}
                onChange={(e) => setSpread(Number(e.target.value))}
                className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[#1769e0]"
                aria-label="Spread sensors out (exploded view)"
              />
            </label>
            <button
              type="button"
              onClick={() => setSpread(0)}
              disabled={!exploring || spread === 0}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-navy hover:bg-mist disabled:opacity-40"
            >
              <Shrink className="h-3.5 w-3.5" aria-hidden="true" /> Reassemble
            </button>
            <button
              type="button"
              onClick={() => {
                setTouched(true)
                setTour((t) => !t)
              }}
              disabled={!exploring}
              aria-pressed={tour}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40 ${
                tour ? 'bg-primary text-white' : 'bg-mist text-navy hover:bg-sky'
              }`}
            >
              {tour ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
              Auto Tour
            </button>
          </div>
        </div>

        <div className="h-[560px] lg:h-full">
          <InfoPanel scene={scene} sensors={sensors} selected={selected} onSelect={(id) => (exploring ? select(id) : undefined)} />
        </div>
      </div>
    </div>
  )
}

function IconBtn({ label, children, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-mist text-navy hover:bg-sky disabled:opacity-40"
      {...props}
    >
      {children}
    </button>
  )
}
