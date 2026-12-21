import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import Photo from '../Photo.jsx'
import Reveal, { SectionHeading } from '../Reveal.jsx'
import { useReducedMotion } from '../../lib/media.js'

const INDUSTRIES = [
  { slot: 'industry-restaurant', title: 'Restaurants', text: 'Kitchens, LPG lines and cold storage.', sensors: ['GL100', 'TS200', 'DS100'] },
  { slot: 'industry-hotel', title: 'Hotels', text: 'Guest floors, kitchens and service doors.', sensors: ['DS100', 'MS100', 'GL100'] },
  { slot: 'industry-hospital', title: 'Hospitals', text: 'Medicine fridges, pumps and corridors.', sensors: ['TS200', 'PS300', 'MS100'] },
  { slot: 'industry-coldstorage', title: 'Cold Storage', text: 'Chamber temperature and door discipline.', sensors: ['TS200', 'DS100'] },
  { slot: 'industry-factory', title: 'Factories', text: 'Pipelines, gas points and restricted areas.', sensors: ['PS300', 'GL100', 'MS100'] },
  { slot: 'industry-parking', title: 'Parking', text: 'Bay occupancy, ramps and shutter gates.', sensors: ['CS100', 'MS100', 'DS100'] },
]

function TiltCard({ item, index }) {
  const reduced = useReducedMotion()
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const rx = useSpring(useTransform(my, [0, 1], [7, -7]), { stiffness: 200, damping: 18 })
  const ry = useSpring(useTransform(mx, [0, 1], [-9, 9]), { stiffness: 200, damping: 18 })

  const onMove = (e) => {
    if (reduced) return
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width)
    my.set((e.clientY - r.top) / r.height)
  }
  const reset = () => {
    mx.set(0.5)
    my.set(0.5)
  }

  return (
    <Reveal delay={(index % 3) * 0.08} className="perspective">
      <motion.article
        onMouseMove={onMove}
        onMouseLeave={reset}
        style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}
        className="group card-lift relative h-[340px] overflow-hidden p-0"
      >
        <Photo slot={item.slot} alt={item.title} className="absolute inset-0 h-full w-full" rounded="rounded-2xl" zoom sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-navy/85 via-navy/25 to-transparent" aria-hidden="true" />
        <div className="absolute inset-x-0 bottom-0 p-5" style={{ transform: 'translateZ(40px)' }}>
          <h3 className="text-xl font-bold text-white">{item.title}</h3>
          <p className="mt-1 text-sm text-slate-200">{item.text}</p>
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`Sensors used in ${item.title}`}>
            {item.sensors.map((c) => (
              <li key={c} className="glass rounded-full px-2.5 py-1 text-[11px] font-semibold text-navy">
                {c}
              </li>
            ))}
          </ul>
        </div>
      </motion.article>
    </Reveal>
  )
}

export default function Industries() {
  return (
    <section className="section bg-mist">
      <div className="container-x">
        <SectionHeading eyebrow="Industries" title="Industries We Protect">
          The same six sensors, placed where each industry needs them most.
        </SectionHeading>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {INDUSTRIES.map((item, i) => (
            <TiltCard key={item.slot} item={item} index={i} />
          ))}
        </div>
      </div>
    </section>
  )
}
