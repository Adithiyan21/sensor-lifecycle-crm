import { Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Check, Repeat2 } from 'lucide-react'
import Reveal from './Reveal.jsx'
import { useSite } from '../lib/site.js'
import { useCan3D } from '../lib/media.js'
import { LazySensorView } from './three/lazy.js'
import { FAMILIES, familyCopy, familyHref, familyModel, familyPhoto, getProduct, inr, productsOf } from '../lib/catalogue.js'
import Photo from './Photo.jsx'

const FLIP_MS = 600

/** Front face shared by every family card. */
function CardFront({ f, flagship, onOpen, canFlip, onFlip }) {
  return (
    <div className="flex h-full flex-col">
      <div className="p-3 pb-0">
        <Photo
          slot={familyPhoto(f.slug)}
          alt={`${f.name} sensors`}
          className="aspect-video w-full"
          rounded="rounded-xl"
          zoom
          sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
        />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-md bg-mist px-2 py-0.5 text-xs font-semibold text-navy">{f.productCount} products</span>
          <span className="chip border-sky bg-sky py-0.5 text-primary">{f.validityRange}</span>
        </div>
        <h3 className="mt-3 text-lg font-bold">
          {/* The whole card opens the family; this keeps it reachable by keyboard now the View button is gone */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpen()
            }}
            className="rounded text-left hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            aria-label={`View ${f.name} sensors`}
          >
            {f.name}
          </button>
        </h3>
        <p className="mt-1 line-clamp-2 text-sm">{f.tagline}</p>
        <div className="mt-auto flex items-end justify-between pt-4">
          <p className="text-xs">
            from <span className="block font-display text-xl font-bold text-navy">₹{inr(f.priceFrom)}</span>
          </p>
          <div className="flex gap-1.5">
            {canFlip && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onFlip()
                }}
                className="rounded-lg border border-line p-2 text-body hover:border-primary hover:text-primary"
                aria-label={`Show ${f.name} in 3D`}
              >
                <Repeat2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function FamilyCard({ f, index }) {
  const { openProduct } = useSite()
  const can3D = useCan3D()
  const copy = familyCopy(f) // feature copy: the 6 original families only
  const flagship = getProduct(f.flagship)
  const model = familyModel(f) // every family has a 3D model (its flagship's)
  // back-of-card bullets: feature copy where we have it, otherwise the family's products
  const bullets = copy?.features ?? productsOf(f.slug).map((p) => p.name)
  const canFlip = Boolean(model) && can3D
  const [flipped, setFlipped] = useState(false)
  const [showView, setShowView] = useState(false)
  const open = () => openProduct(flagship.code)

  // mount the 3D view only once the flip has finished (and drop it straight away on flip-back)
  useEffect(() => {
    if (!flipped || !canFlip) {
      setShowView(false)
      return undefined
    }
    const id = setTimeout(() => setShowView(true), FLIP_MS)
    return () => clearTimeout(id)
  }, [flipped, canFlip])

  return (
    <Reveal delay={(index % 3) * 0.08} className="perspective">
      <article
        id={f.slug}
        className="group relative h-[470px] scroll-mt-28 cursor-pointer"
        onClick={open}
        onMouseEnter={() => canFlip && setFlipped(true)}
        onMouseLeave={() => setFlipped(false)}
      >
        <div
          className="preserve-3d relative h-full w-full transition-transform ease-[cubic-bezier(.22,1,.36,1)]"
          style={{ transform: flipped ? 'rotateY(180deg)' : 'none', transitionDuration: `${FLIP_MS}ms` }}
        >
          {/* front */}
          <div className="backface-hidden card-lift absolute inset-0 overflow-hidden" aria-hidden={flipped}>
            <CardFront f={f} flagship={flagship} onOpen={open} canFlip={canFlip} onFlip={() => setFlipped((v) => !v)} />
          </div>

          {/* back (3D) — every family */}
          {canFlip && (
            <div className="backface-hidden card absolute inset-0 flex flex-col overflow-hidden" style={{ transform: 'rotateY(180deg)' }} aria-hidden={!flipped}>
              <div className="blueprint relative m-3 mb-0 h-60 overflow-hidden rounded-xl bg-mist">
                {showView ? (
                  <Suspense fallback={null}>
                    <LazySensorView type={model} className="absolute inset-0" />
                  </Suspense>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-body">Loading 3D…</div>
                )}
                <span className="absolute left-2 top-2 chip py-0.5 text-[10px]">3D · {flagship.code}</span>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-base font-bold">{f.name}</h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {bullets.slice(0, 3).map((x) => (
                    <li key={x} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> {x}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex gap-2 pt-4">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      open()
                    }}
                    className="btn-outline flex-1 py-2"
                  >
                    Details
                  </button>
                  <Link to={familyHref(f.slug)} onClick={(e) => e.stopPropagation()} className="btn-primary flex-1 py-2">
                    View all <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </article>
    </Reveal>
  )
}

/** "Sensors for every site" — 11 family cards, in catalogue order. */
export default function SensorCards() {
  const { requestViews } = useSite()
  const can3D = useCan3D()
  useEffect(() => {
    if (can3D) requestViews()
  }, [can3D, requestViews])

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {FAMILIES.map((f, i) => (
        <FamilyCard key={f.slug} f={f} index={i} />
      ))}
    </div>
  )
}
