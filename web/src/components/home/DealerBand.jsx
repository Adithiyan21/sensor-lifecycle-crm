import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { animate, useInView } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import Photo from '../Photo.jsx'
import Reveal from '../Reveal.jsx'
import { CATALOGUE, FAMILIES } from '../../lib/catalogue.js'
import { TERRITORIES_BY_STATE } from '../../config/salesforce.js'

// Real numbers from our own data — no invented install counts.
const STATS = [
  { value: CATALOGUE.length, label: `Sensors in ${FAMILIES.length} families` },
  { value: Object.values(TERRITORIES_BY_STATE).flat().length, label: 'Dealer territories' },
  { value: Object.keys(TERRITORIES_BY_STATE).length, label: 'States served' },
  { value: Math.max(...CATALOGUE.map((p) => p.validityMonths)), label: 'Months max validity' },
  { value: 1, label: 'Working day to call back' },
]

function CountUp({ to }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true })
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!inView) return undefined
    const c = animate(0, to, { duration: 1.4, ease: 'easeOut', onUpdate: (v) => setN(Math.round(v)) })
    return () => c.stop()
  }, [inView, to])
  return <span ref={ref}>{n}</span>
}

export default function DealerBand() {
  return (
    <section className="section bg-white">
      <div className="container-x">
        <div className="card grid overflow-hidden lg:grid-cols-2">
          <Photo slot="dealer" alt="Electronics shop owner" className="h-72 lg:h-full" rounded="rounded-none" sizes="(min-width: 1024px) 50vw, 100vw" />
          <Reveal className="p-8 sm:p-12">
            <p className="eyebrow">
              <span className="h-px w-6 bg-primary" aria-hidden="true" /> Dealers
            </p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Sell Sensora in your city</h2>
            <p className="mt-4 text-lg leading-relaxed">
              We're appointing dealers in Chennai, Coimbatore, Madurai, Kochi and Thiruvananthapuram. Get dealer pricing,
              training and leads from your territory.
            </p>
            <Link to="/become-a-dealer" className="btn-primary mt-8">
              Become a Dealer <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Reveal>
        </div>

        <dl className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {STATS.map((s) => (
            <div key={s.label} className="card flex flex-col p-5 text-center">
              <dt className="order-2 mt-1 text-xs">{s.label}</dt>
              <dd className="font-display text-4xl font-bold text-primary tabular-nums">
                <CountUp to={s.value} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
