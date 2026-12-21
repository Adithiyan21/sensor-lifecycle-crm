import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Box, Check, Image as ImageIcon, Star, ThumbsDown, ThumbsUp, X } from 'lucide-react'
import { useCan3D } from '../lib/media.js'
import { LazyModelViewer } from './three/lazy.js'
import { CTA_LABEL } from '../config/site.js'
import { familyCopy, familyHref, familyOf, getProduct, inr, productPhoto, quoteHref } from '../lib/catalogue.js'
import { getSampleReviews } from '../data/sampleReviews.js'
import { PRODUCT_MODEL_TYPES } from '../data/productModelTypes.js'
import Photo from './Photo.jsx'
import products3D from '../data/products.json' // flagship products with extra family feature copy

const HAS_RICH_COPY = new Set(products3D.map((p) => p.code))

export default function ProductModal({ code, onClose }) {
  const product = getProduct(code)
  const family = familyOf(code)
  const copy = familyCopy(family)
  const reviews = product ? getSampleReviews(product) : []
  const modelType = copy?.model ?? PRODUCT_MODEL_TYPES[code]
  const can3D = useCan3D() && Boolean(modelType)
  const [mode, setMode] = useState('image')
  const [reviewsOpen, setReviewsOpen] = useState(false)
  const [reviewVotes, setReviewVotes] = useState({})
  const closeBtn = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!product) return undefined
    setMode('image')
    setReviewsOpen(false)
    setReviewVotes({})
    const prevFocus = document.activeElement
    window.__lenis?.stop()
    document.documentElement.style.overflow = 'hidden'
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    setTimeout(() => closeBtn.current?.focus({ preventScroll: true }), 50)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.__lenis?.start()
      document.documentElement.style.overflow = ''
      prevFocus?.focus?.({ preventScroll: true })
    }
  }, [product, onClose])

  const viewAll = () => {
    onClose()
    navigate(familyHref(family.slug))
  }

  return (
    <AnimatePresence>
      {product && family && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-navy/40 p-0 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
            data-lenis-prevent
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 260 }}
          >
            <div className="grid md:grid-cols-2">
              {/* media */}
              <div className="relative bg-mist p-4 sm:p-6">
                <div className="relative aspect-video overflow-hidden rounded-2xl bg-white">
                  {mode === '3d' && can3D ? (
                    <Suspense fallback={<div className="h-full w-full animate-pulse bg-sky" />}>
                      <LazyModelViewer type={modelType} />
                    </Suspense>
                  ) : (
                    <Photo slot={productPhoto(product.code)} alt={`${product.name} (${product.code})`} className="h-full w-full" rounded="rounded-none" sizes="(min-width: 768px) 440px, 100vw" />
                  )}
                </div>
                {can3D && (
                  <div className="mt-3 inline-flex rounded-xl border border-line bg-white p-1 text-xs font-semibold" role="group" aria-label="Media">
                    {[
                      ['image', 'Photo', ImageIcon],
                      ['3d', '3D model', Box],
                    ].map(([m, label, Icon]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMode(m)}
                        aria-pressed={mode === m}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${mode === m ? 'bg-primary text-white' : 'text-body hover:text-navy'}`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* details */}
              <div className="p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="chip border-sky bg-sky text-primary">{family.name}</span>
                    <h2 id="product-modal-title" className="mt-3 text-2xl font-bold">
                      {product.name}
                    </h2>
                  </div>
                  <button ref={closeBtn} type="button" onClick={onClose} className="rounded-full p-2 text-body hover:bg-mist hover:text-navy" aria-label="Close">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <p className="mt-3 leading-relaxed">{product.description}</p>

                {/* the original flagship products keep their richer copy */}
                {HAS_RICH_COPY.has(product.code) && copy && (
                  <>
                    <h3 className="mt-6 text-sm font-semibold">Key features</h3>
                    <ul className="mt-2 grid gap-1.5 text-sm">
                      {copy.features.map((x) => (
                        <li key={x} className="flex gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> {x}
                        </li>
                      ))}
                    </ul>
                    <h3 className="mt-6 text-sm font-semibold">Applications</h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {copy.applications.map((a) => (
                        <span key={a} className="chip">{a}</span>
                      ))}
                    </div>
                  </>
                )}

                <h3 className="mt-6 text-sm font-semibold">Specifications</h3>
                <table className="mt-2 w-full overflow-hidden rounded-xl border border-line text-sm">
                  <tbody className="divide-y divide-line">
                    {[
                      ['Code', product.code],
                      ['Family', family.name],
                      ['Validity', `${product.validityMonths} months`],
                      ['Installation', product.installationIncluded ? 'Included — certified technician' : 'Self-install'],
                      ['Price from', `₹${inr(product.standardPrice)} + GST`],
                    ].map(([k, v]) => (
                      <tr key={k}>
                        <th scope="row" className="w-36 bg-mist px-3 py-2 text-left font-medium text-navy">{k}</th>
                        <td className="px-3 py-2">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <section className="mt-6 border-t border-line pt-5" aria-labelledby="product-reviews-title">
                  <button
                    type="button"
                    onClick={() => setReviewsOpen((open) => !open)}
                    aria-expanded={reviewsOpen}
                    aria-controls="product-reviews-list"
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-white p-4 text-left transition-colors hover:border-primary"
                  >
                    <span>
                      <span id="product-reviews-title" className="block font-semibold text-navy">Ratings &amp; reviews</span>
                      <span className="mt-1 flex items-center gap-1 text-sm text-body">
                        <span className="font-bold text-navy">4.3</span>
                        <span className="flex text-amber-500" aria-label="Rated 4.3 out of 5">
                          {[1, 2, 3, 4, 5].map((star) => <Star key={star} className={`h-3.5 w-3.5 ${star < 5 ? 'fill-current' : ''}`} aria-hidden="true" />)}
                        </span>
                        <span>Good · 4 sample ratings</span>
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-primary">{reviewsOpen ? 'Hide' : 'View reviews'}</span>
                  </button>
                  {reviewsOpen && (
                    <div id="product-reviews-list" className="mt-3 space-y-3">
                      <p className="rounded-lg bg-sky px-3 py-2 text-xs text-navy">
                        Sample reviews for layout preview. Replace these with feedback from your customers before publishing them as real reviews.
                      </p>
                      {reviews.map((review, index) => (
                        <article key={review.title} className="rounded-xl border border-line p-3">
                          <div className="flex items-center justify-between gap-3">
                            <span className="flex text-amber-500" aria-label={`${review.rating} out of 5 stars`}>
                              {[1, 2, 3, 4, 5].map((star) => <Star key={star} className={`h-3.5 w-3.5 ${star <= review.rating ? 'fill-current' : ''}`} aria-hidden="true" />)}
                            </span>
                            <span className="text-xs text-body">{review.date}</span>
                          </div>
                          <h3 className="mt-2 text-sm font-semibold text-navy">{review.title}</h3>
                          <p className="mt-1 text-sm leading-relaxed">{review.body}</p>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                            <div>
                              <p className="text-xs font-medium text-navy">{review.customer} · {review.location}</p>
                              <p className="mt-1 text-[11px] font-medium text-primary">Verified purchase · {review.date} (sample)</p>
                            </div>
                            <div className="flex gap-1.5" aria-label={`Was review ${index + 1} helpful?`}>
                              {[
                                { value: 'helpful', label: 'Helpful', Icon: ThumbsUp, base: 2 },
                                { value: 'notHelpful', label: 'Not helpful', Icon: ThumbsDown, base: 0 },
                              ].map(({ value, label, Icon, base }) => {
                                const active = reviewVotes[index] === value
                                const other = reviewVotes[index] && reviewVotes[index] !== value
                                const count = Math.max(0, base + (active ? 1 : 0) - (other && value === 'helpful' ? 1 : 0) - (other && value === 'notHelpful' ? 1 : 0))
                                return (
                                  <button
                                    key={value}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => setReviewVotes((votes) => ({ ...votes, [index]: active ? null : value }))}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs transition-colors ${active ? 'border-primary bg-sky text-primary' : 'border-line text-body hover:border-primary hover:text-primary'}`}
                                  >
                                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />{label} {count}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                <div className="mt-6 flex flex-wrap gap-2">
                  <Link to={quoteHref(product.code)} onClick={onClose} className="btn-outline border-primary text-primary">
                    {CTA_LABEL}
                  </Link>
                  <button type="button" onClick={onClose} className="btn-outline">Close</button>
                </div>
                <button type="button" onClick={viewAll} className="btn-primary mt-3 w-full py-3.5 text-base">
                  View all {/sensors$/i.test(family.name) ? family.name : `${family.name} sensors`} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
