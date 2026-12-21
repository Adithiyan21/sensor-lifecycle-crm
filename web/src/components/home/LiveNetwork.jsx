import { useEffect, useRef, useState } from 'react'
import { useInView } from 'framer-motion'
import { Activity } from 'lucide-react'
import { SectionHeading } from '../Reveal.jsx'

// Demo telemetry — not connected to real devices.
const TILES = [
  { code: 'TS200', name: 'Cold room', place: 'Hotel, Kochi', unit: '°C', base: 3.6, amp: 0.6, digits: 1, warnAbove: 5, days: 214 },
  { code: 'PS300', name: 'Pump line', place: 'Factory, Coimbatore', unit: 'bar', base: 2.4, amp: 0.12, digits: 2, warnAbove: 2.7, days: 96 },
  { code: 'GL100', name: 'Kitchen LPG', place: 'Restaurant, Chennai', unit: 'ppm', base: 7, amp: 4, digits: 0, warnAbove: 40, days: 151 },
  { code: 'CS100', name: 'Bay B-12', place: 'Mall, Madurai', unit: '% occ.', base: 78, amp: 12, digits: 0, warnAbove: 101, days: 512 },
  { code: 'DS100', name: 'Service door', place: 'Hospital, Chennai', unit: 'opens/h', base: 9, amp: 5, digits: 0, warnAbove: 30, days: 23 },
  { code: 'MS100', name: 'Corridor 2F', place: 'Hotel, Thiruvananthapuram', unit: 'events/h', base: 14, amp: 8, digits: 0, warnAbove: 60, days: 388 },
]
const POINTS = 28

function seedSeries(t) {
  return Array.from({ length: POINTS }, (_, i) => t.base + Math.sin(i * 0.6 + t.base) * t.amp * 0.6)
}

function Sparkline({ data, warn }) {
  const min = Math.min(...data)
  const max = Math.max(...data)
  const span = max - min || 1
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 100},${28 - ((v - min) / span) * 24 - 2}`).join(' ')
  const color = warn ? '#d97706' : '#1769e0'
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-10 w-full" aria-hidden="true">
      <polyline points={`0,30 ${pts} 100,30`} fill={color} fillOpacity="0.08" stroke="none" />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

const countdown = (secs) => {
  const d = Math.floor(secs / 86400)
  const h = Math.floor((secs % 86400) / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60
  return `${d}d ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function LiveNetwork() {
  const ref = useRef(null)
  const inView = useInView(ref, { margin: '200px' })
  const [series, setSeries] = useState(() => TILES.map(seedSeries))
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!inView) return undefined
    const id = setInterval(() => {
      setTick((t) => t + 1)
      setSeries((all) =>
        all.map((s, i) => {
          const t = TILES[i]
          const last = s[s.length - 1]
          const next = last + (Math.random() - 0.5) * t.amp * 0.5 + (t.base - last) * 0.15
          return [...s.slice(1), next]
        }),
      )
    }, 1000)
    return () => clearInterval(id)
  }, [inView])

  return (
    <section ref={ref} className="section bg-mist">
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading eyebrow="Live sensor network" title="Every sensor, at a glance">
            Readings, health and time-to-expiry for each installed sensor.
          </SectionHeading>
          <span className="chip border-amber-200 bg-amber-50 text-amber-800">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" /> Demo data
          </span>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-live="off">
          {TILES.map((t, i) => {
            const data = series[i]
            const v = data[data.length - 1]
            const warn = v > t.warnAbove || t.days < 30
            const secs = t.days * 86400 - tick + i * 3777
            return (
              <div key={t.code} className="card-lift p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-sm font-semibold text-navy">{t.name}</p>
                    <p className="text-xs">{t.place}</p>
                  </div>
                  <span className="rounded-md bg-mist px-2 py-0.5 font-mono text-[11px] font-semibold text-navy">{t.code}</span>
                </div>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-bold tabular-nums text-navy">{v.toFixed(t.digits)}</span>
                  <span className="text-sm">{t.unit}</span>
                </div>
                <Sparkline data={data} warn={warn} />
                <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs">
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className={`h-2 w-2 rounded-full ${warn ? 'bg-amber-500' : 'bg-emerald-500'} animate-pulse`} />
                    {warn ? (t.days < 30 ? 'Renew soon' : 'Check') : 'Healthy'}
                  </span>
                  <span className="tabular-nums">Expires in {countdown(secs)}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
