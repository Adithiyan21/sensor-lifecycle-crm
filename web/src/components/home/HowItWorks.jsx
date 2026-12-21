import { useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useAnimationFrame,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion'
import { BadgeCheck } from 'lucide-react'
import Photo from '../Photo.jsx'
import { SectionHeading } from '../Reveal.jsx'
import BikeRider from './BikeRider.jsx'
import { HOW_IT_WORKS_STEPS, MAX_STEPS } from '../../data/howItWorks.js'
import { scrollToY } from '../../lib/site.js'

const STEPS = HOW_IT_WORKS_STEPS.slice(0, MAX_STEPS)
const N = STEPS.length
const SEGMENTS = Math.max(1, N - 1)
// a little dwell at both ends so Step 1 / the last step stay put for a moment
const LEAD_IN = 0.04
const LEAD_OUT = 0.96
const WHEEL_TURNS_PER_STEP = 3

export default function HowItWorks() {
  const ref = useRef(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.4 })
  const raw = reduced ? scrollYProgress : smooth

  // 0 → 1 between the first and last step (transform/opacity only — no layout properties)
  const p = useTransform(raw, [LEAD_IN, LEAD_OUT], [0, 1], { clamp: true })
  const travel = useTransform(p, (v) => `${v * 100}%`) // translateX of the bike wrapper (= track width)

  // bike motion: wheels turn with distance, lean + speed lines with velocity, face the direction of travel
  const velocity = useVelocity(p)
  const speed = useTransform(velocity, (v) => (reduced ? 0 : Math.min(1, Math.abs(v) * 5)))
  const wheelSpin = useTransform(p, (v) => (reduced ? 0 : v * 360 * SEGMENTS * WHEEL_TURNS_PER_STEP))
  const lean = useTransform(speed, (s) => -5 * s)
  const facing = useMotionValue(1)
  const bob = useMotionValue(0)
  useMotionValueEvent(velocity, 'change', (v) => {
    if (v > 0.02) facing.set(1)
    else if (v < -0.02) facing.set(-1)
  })
  useAnimationFrame((t) => {
    if (!reduced) bob.set(Math.sin(t / 55) * 1.3 * speed.get())
  })

  const [active, setActive] = useState(0)
  const activeRef = useRef(0)
  // React state changes only when the step changes — not on every scroll frame
  useMotionValueEvent(p, 'change', (v) => {
    const i = Math.min(N - 1, Math.max(0, Math.round(v * SEGMENTS)))
    if (i !== activeRef.current) {
      activeRef.current = i
      setActive(i)
    }
  })

  /** Scroll so the timeline lands on step i — the bike rides there. */
  const goTo = (i) => {
    const el = ref.current
    if (!el) return
    const target = Math.min(N - 1, Math.max(0, i))
    const top = el.getBoundingClientRect().top + window.scrollY
    const scrollable = el.offsetHeight - window.innerHeight
    const r = LEAD_IN + (target / SEGMENTS) * (LEAD_OUT - LEAD_IN)
    scrollToY(top + r * scrollable + 1, reduced)
  }
  const focusStep = (i) => ref.current?.querySelector(`[data-step="${i}"]`)?.focus({ preventScroll: true })
  const onKeyDown = (e) => {
    const map = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    let next
    if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = N - 1
    else if (map[e.key] !== undefined) next = Math.min(N - 1, Math.max(0, active + map[e.key]))
    else return
    e.preventDefault()
    goTo(next)
    focusStep(next)
  }

  const step = STEPS[active]
  const half = `calc(100% / ${2 * N})` // distance from the edge to the first/last node centre

  return (
    <section ref={ref} className="relative bg-white" style={{ height: `${N * 55 + 60}vh` }} aria-labelledby="how-title">
      <div className="sticky top-16 flex min-h-[calc(100vh-4rem)] flex-col justify-center py-10">
        <div className="container-x w-full">
          <SectionHeading eyebrow="How it works" title={<span id="how-title">One sensor, tracked for life</span>} />

          {/* ── timeline ─────────────────────────────────────────── */}
          <div className="relative mt-10">
            {/* road with the rider — runs exactly from the first step's centre to the last */}
            <div className="relative h-[60px] sm:h-[84px]" aria-hidden="true">
              <div className="absolute bottom-0 h-1.5" style={{ left: half, right: half }}>
                <div className="absolute inset-0 rounded-full bg-line" />
                <motion.div
                  className="absolute inset-0 origin-left rounded-full bg-gradient-to-r from-primary/70 to-primary will-change-transform"
                  style={{ scaleX: p }}
                />
                {/* lane markings */}
                <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.9)_0_8px,transparent_8px_16px)]" />
                {/* the wrapper moves by its own width (= the road), the bike sits on its left edge */}
                <motion.div className="absolute inset-0 will-change-transform" style={{ x: travel }}>
                  <div className="absolute bottom-full left-0 -translate-x-1/2 translate-y-[2px]">
                    <BikeRider wheelSpin={wheelSpin} lean={lean} bob={bob} speed={speed} facing={facing} />
                  </div>
                </motion.div>
              </div>
            </div>

            {/* step nodes — real buttons: click / tap / arrow keys */}
            <ol
              className="relative grid"
              style={{ gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))` }}
              onKeyDown={onKeyDown}
              aria-label="Lifecycle steps"
            >
              {STEPS.map((s, i) => {
                const isActive = i === active
                const done = i < active
                return (
                  <li key={s.title} className="flex flex-col items-center text-center">
                    {/* connector from the road down to the step */}
                    <span
                      className={`h-4 w-0.5 rounded-full transition-colors duration-300 ${i <= active ? 'bg-primary' : 'bg-line'}`}
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      data-step={i}
                      onClick={() => goTo(i)}
                      aria-current={isActive ? 'step' : undefined}
                      aria-label={`Step ${i + 1}: ${s.title}`}
                      tabIndex={isActive ? 0 : -1}
                      className="group flex flex-col items-center rounded-xl px-1 outline-offset-4"
                    >
                      <span
                        className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition-[background-color,border-color,color,transform,box-shadow] duration-300 sm:h-12 sm:w-12 ${
                          isActive
                            ? 'scale-110 border-primary bg-primary text-white shadow-[0_0_0_6px_rgba(23,105,224,0.15),0_8px_24px_-8px_rgba(23,105,224,0.7)]'
                            : done
                              ? 'border-primary bg-sky text-primary'
                              : 'border-line bg-white text-body group-hover:border-primary/50 group-hover:text-primary'
                        }`}
                      >
                        <s.icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                      </span>
                      <span
                        className={`mt-3 hidden text-sm font-semibold transition-colors sm:block ${
                          isActive ? 'text-primary' : 'text-navy group-hover:text-primary'
                        }`}
                      >
                        {s.title}
                      </span>
                      <span className="mt-0.5 hidden text-xs text-body lg:block">Step {i + 1}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>

          {/* ── detail card (fixed min-height so nothing below shifts) ─────────── */}
          <div className="relative mt-8 min-h-[300px]" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                initial={{ opacity: 0, y: reduced ? 0 : 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduced ? 0 : -12 }}
                transition={{ duration: reduced ? 0.15 : 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="card grid overflow-hidden md:grid-cols-[1.1fr_1fr]"
              >
                <Photo slot={step.slot} alt={step.title} className="h-52 md:h-[300px]" rounded="rounded-none" sizes="(min-width: 768px) 55vw, 100vw" />
                <div className="flex flex-col justify-center p-7">
                  <p className="eyebrow">
                    <BadgeCheck className="h-4 w-4" aria-hidden="true" /> Step {active + 1} of {N}
                  </p>
                  <h3 className="mt-2 text-2xl font-bold">{step.title}</h3>
                  <p className="mt-3 leading-relaxed">{step.text}</p>
                  <div className="mt-6 flex gap-1.5" aria-hidden="true">
                    {STEPS.map((s, i) => (
                      <span
                        key={s.title}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          i === active ? 'w-6 bg-primary' : i < active ? 'w-1.5 bg-primary/50' : 'w-1.5 bg-line'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}
