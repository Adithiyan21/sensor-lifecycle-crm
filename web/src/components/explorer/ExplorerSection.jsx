import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { SectionHeading } from '../Reveal.jsx'
import Photo from '../Photo.jsx'
import SceneCards from './SceneCards.jsx'
import InfoPanel from './InfoPanel.jsx'
import { SCENES } from './sceneConfig.js'
import { useCan3D } from '../../lib/media.js'

// The 3D bundle (three.js etc.) is only downloaded when the section gets near the viewport.
const SensorExplorer = lazy(() => import('./SensorExplorer.jsx'))

function useIntersect(ref, options) {
  const [hit, setHit] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const io = new IntersectionObserver(([e]) => setHit(e.isIntersecting), options)
    io.observe(el)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref])
  return hit
}

/** Mobile / reduced-motion: same scenes and sensor info, photos instead of WebGL. */
function ExplorerFallback() {
  const [tab, setTab] = useState('parking')
  const [selectedId, setSelectedId] = useState(null)
  const scene = SCENES[tab]
  const selected = scene.sensors.find((s) => s.id === selectedId) ?? null
  return (
    <div>
      <SceneCards
        active={tab}
        onChange={(id) => {
          setTab(id)
          setSelectedId(null)
        }}
      />
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.65fr_1fr]">
        <Photo slot={scene.photo} alt={scene.title} className="h-64 sm:h-96 lg:h-full" sizes="(min-width: 1024px) 60vw, 100vw" />
        <div className="h-[560px]">
          <InfoPanel scene={scene} sensors={scene.sensors} selected={selected} onSelect={setSelectedId} />
        </div>
      </div>
    </div>
  )
}

export default function ExplorerSection() {
  const ref = useRef(null)
  const can3D = useCan3D()
  const near = useIntersect(ref, { rootMargin: '400px 0px' }) // start loading early
  const visible = useIntersect(ref, { threshold: 0 }) // render frames only while on screen
  const inView = useIntersect(ref, { threshold: 0.35 }) // play intro / auto-assemble
  const [load, setLoad] = useState(false)
  useEffect(() => {
    if (near) setLoad(true)
  }, [near])

  return (
    <section ref={ref} id="explore" className="section bg-white" aria-labelledby="explore-title">
      <div className="container-x">
        <SectionHeading eyebrow="Interactive" title={<span id="explore-title">Explore Sensora Solutions</span>}>
          See where each sensor goes and what it watches. Rotate the scene, spread the sensors out, or take the auto tour.
        </SectionHeading>

        <div className="mt-10">
          {!can3D ? (
            <ExplorerFallback />
          ) : load ? (
            <Suspense fallback={<Placeholder />}>
              <SensorExplorer inView={inView} visible={visible} />
            </Suspense>
          ) : (
            <Placeholder />
          )}
        </div>
      </div>
    </section>
  )
}

function Placeholder() {
  return (
    <div className="blueprint flex h-[600px] items-center justify-center rounded-2xl border border-line">
      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading 3D explorer" />
    </div>
  )
}
