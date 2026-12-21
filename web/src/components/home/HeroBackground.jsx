import { useEffect, useRef, useState } from 'react'
import Photo from '../Photo.jsx'
import { useReducedMotion } from '../../lib/media.js'

// Slides use images.json slots (swap photos via /image-review). Same container + overlay
// pattern as the Contact banner: absolute <Photo rounded-none> under a white gradient wash.
export const HERO_SLIDES = [
  { slot: 'hero-parking', label: 'Smart parking' },
  { slot: 'industry-coldstorage', label: 'Cold storage' },
  { slot: 'industry-restaurant', label: 'Commercial kitchens' },
  { slot: 'industry-factory', label: 'Factory pipelines' },
  { slot: 'industry-parking', label: 'Parking lots' },
]
// Products page header: product + application scenes
export const PRODUCT_SLIDES = [
  { slot: 'sensor-pressure', label: 'Pressure sensing' },
  { slot: 'industry-factory', label: 'Factory lines' },
  { slot: 'family-level', label: 'Tank level' },
  { slot: 'industry-coldstorage', label: 'Cold storage' },
  { slot: 'family-laboratory', label: 'Laboratories' },
  { slot: 'sensor-parking', label: 'Smart parking' },
]
// Become a Dealer: shop, stock, training, installation
export const DEALER_SLIDES = [
  { slot: 'dealer', label: 'Dealer showroom' },
  { slot: 'dealer-store', label: 'Retail display' },
  { slot: 'dealer-warehouse', label: 'Stock & distribution' },
  { slot: 'dealer-training', label: 'Product training' },
  { slot: 'step-install', label: 'Certified installation' },
]

// white wash variants (all keep navy text sharp)
const WASH = {
  hero: 'bg-gradient-to-b from-white via-white/90 to-white/70 lg:bg-gradient-to-r lg:from-white lg:via-white/90 lg:to-white/50',
  page: 'bg-gradient-to-b from-white via-white/88 to-white/75 lg:bg-gradient-to-r lg:from-white lg:via-white/85 lg:to-white/40',
  soft: 'bg-white/80', // behind cards/forms — photo is only a hint
  none: '', // caller supplies its own overlay
}
const INTERVAL_MS = 6000
const FADE_MS = 1400

export default function HeroBackground({ slides = HERO_SLIDES, wash = 'hero', indicators = true }) {
  const reduced = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [running, setRunning] = useState(true)
  const ref = useRef(null)

  // only cycle while the hero is on screen and the tab is visible
  useEffect(() => {
    const el = ref.current
    const io = new IntersectionObserver(([e]) => setRunning(e.isIntersecting && !document.hidden))
    io.observe(el)
    const onVis = () => setRunning(!document.hidden && el.getBoundingClientRect().bottom > 0)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  // one timer per slide — restarts on every change, so a clicked slide gets its full time
  useEffect(() => {
    if (reduced || !running) return undefined
    const id = setTimeout(() => setIndex((i) => (i + 1) % slides.length), INTERVAL_MS)
    return () => clearTimeout(id)
  }, [index, reduced, running])

  return (
    <div ref={ref} className="absolute inset-0 z-0 overflow-hidden">
      {/* stacked photos — only opacity (and a slow scale on the visible one) animate */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {slides.map((s, i) => {
          const on = i === index
          return (
            <div
              key={s.slot}
              className="absolute inset-0 will-change-[opacity,transform]"
              style={{
                opacity: on ? 1 : 0,
                // slow "Ken Burns" zoom on the visible slide; off for reduced motion
                transform: !reduced && on ? 'scale(1.08)' : 'scale(1)',
                transition: reduced
                  ? `opacity ${FADE_MS}ms ease-in-out`
                  : `opacity ${FADE_MS}ms ease-in-out, transform ${INTERVAL_MS + FADE_MS}ms linear`,
              }}
            >
              <Photo
                slot={s.slot}
                alt=""
                className="absolute inset-0 h-full w-full"
                rounded="rounded-none"
                priority={i === 0}
                sizes="100vw"
              />
            </div>
          )
        })}

        {/* same wash as the Contact banner (left→right on desktop), top→bottom on small screens
            where the text sits over the photo */}
        <div className={`absolute inset-0 ${WASH[wash] ?? WASH.hero}`} />
        {/* soften the bottom edge into the next section */}
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-white" />
      </div>

      {/* slide indicators (interactive, sit above the wash) */}
      {indicators && slides.length > 1 && (
      <div className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 gap-2 lg:left-auto lg:right-8 lg:translate-x-0">
        {slides.map((s, i) => (
          <button
            key={s.slot}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Show ${s.label} background`}
            aria-pressed={i === index}
            className="group flex h-6 items-center px-0.5"
          >
            <span
              className={`block h-1.5 rounded-full transition-all duration-300 ${
                i === index ? 'w-6 bg-primary' : 'w-1.5 bg-navy/25 group-hover:bg-navy/50'
              }`}
            />
          </button>
        ))}
      </div>
      )}
    </div>
  )
}
