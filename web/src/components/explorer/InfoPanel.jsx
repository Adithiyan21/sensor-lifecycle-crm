import { Link } from 'react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, MapPin } from 'lucide-react'
import Photo from '../Photo.jsx'
import { PRODUCT_BY_CODE, useSite } from '../../lib/site.js'
import { CTA_LABEL } from '../../config/site.js'
import { quoteHref } from '../../lib/catalogue.js'
import { formatINR } from '../../lib/usePageMeta.js'
import { useLiveStatus } from './useLiveStatus.js'

function LiveLine({ product, sensorId }) {
  const status = useLiveStatus(product, sensorId, true)
  if (!status) return null
  return (
    <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
      {status.health} · {status.reading} · Expires in {status.expiresInDays} days
      <span className="sr-only">(demo value)</span>
    </p>
  )
}

/** No three.js imports — also used by the photo-only fallback. */
export default function InfoPanel({ scene, sensors, selected, onSelect }) {
  const { openProduct } = useSite()
  const p = selected ? PRODUCT_BY_CODE[selected.code] : null

  return (
    <div className="card flex h-full flex-col overflow-hidden">
      <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6" data-lenis-prevent>
        <AnimatePresence mode="wait" initial={false}>
          {selected && p ? (
            <motion.div key={selected.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
              <Photo slot={p.copy.photo} alt={p.name} className="aspect-[2/1] w-full" rounded="rounded-xl" sizes="420px" />
              <span className="chip mt-4 border-sky bg-sky text-primary">{p.copy.type}</span>
              <h3 className="mt-2 text-xl font-bold">{p.name}</h3>
              <LiveLine product={p} sensorId={selected.id} />
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-navy">Application</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> {selected.place}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-navy">Description</dt>
                  <dd className="mt-0.5 leading-relaxed">{p.copy.detects}</dd>
                </div>
              </dl>
              <p className="mt-3 text-sm">
                {p.validityMonths}-month validity · from <span className="font-semibold text-navy">₹{formatINR(p.price)}</span>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => openProduct(p.code)} className="btn-outline py-2.5">
                  View Product
                </button>
                <Link to={quoteHref(p.code)} className="btn-primary py-2.5">
                  {CTA_LABEL} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </motion.div>
          ) : (
            <motion.div key={`intro-${scene.id}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
              <p className="eyebrow">{scene.label}</p>
              <h3 className="mt-2 text-xl font-bold">{scene.title}</h3>
              <p className="mt-2 leading-relaxed">{scene.blurb}</p>
              <p className="mt-3 text-sm">Pick a sensor below, or click a blue dot in the scene.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="shrink-0 border-t border-line bg-mist/60 p-4">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-navy">Sensors in this scene</h4>
        <ul className="mt-2 grid gap-1">
          {sensors.map((s) => {
            const sp = PRODUCT_BY_CODE[s.code]
            const active = selected?.id === s.id
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur() // keep focus from scrolling anything
                    onSelect(s.id)
                  }}
                  aria-pressed={active}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    active ? 'bg-primary text-white' : 'text-navy hover:bg-white'
                  }`}
                >
                  <span className={`h-2 w-2 shrink-0 rounded-full ${active ? 'bg-white' : 'bg-primary'}`} />
                  <span className="flex-1 truncate font-medium">{sp?.name ?? s.code}</span>
                  <span className={`hidden text-xs sm:inline ${active ? 'text-sky' : 'text-body'}`}>{s.place}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
