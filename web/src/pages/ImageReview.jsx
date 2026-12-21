import { useEffect } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { imageSlots } from '../lib/images.js'
import { publicUrl } from '../lib/base.js'
import { usePageMeta } from '../lib/usePageMeta.js'

// Internal page (not in the nav): compare the 3 Pexels options per slot.
// To switch, edit src/data/images.json → slots["<slot>"].chosen = 1 | 2 | 3.
export default function ImageReview() {
  usePageMeta('Image review')
  useEffect(() => {
    const m = document.createElement('meta')
    m.name = 'robots'
    m.content = 'noindex, nofollow'
    document.head.appendChild(m)
    return () => m.remove()
  }, [])

  const slots = imageSlots()

  return (
    <section className="py-10">
      <div className="container-x">
        <h1 className="text-2xl font-bold text-brand-900">Image review</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">
          Up to three options per slot (Openverse photos or in-house renders). To use a different one, set <code className="rounded bg-slate-100 px-1">chosen</code> to
          1, 2 or 3 for that slot in <code className="rounded bg-slate-100 px-1">web/src/data/images.json</code>. Re-running{' '}
          <code className="rounded bg-slate-100 px-1">npm run fetch:images</code> keeps your choice.
        </p>

        {!slots.length && (
          <p className="mt-8 rounded-md bg-amber-50 p-4 text-sm text-amber-900">
            No photos yet. Add your Pexels key to <code>web/.env.local</code> (see .env.local.example) and run{' '}
            <code>npm run fetch:images</code>.
          </p>
        )}

        <div className="mt-8 space-y-10">
          {slots.map(([slot, s]) => (
            <div key={slot}>
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h2 className="font-mono text-lg font-semibold text-brand-900">{slot}</h2>
                <span className="text-sm text-slate-500">“{s.query}”</span>
              </div>
              <div className="mt-3 grid gap-4 md:grid-cols-3">
                {s.options.map((o, i) => {
                  const chosen = (s.chosen ?? 1) === i + 1
                  return (
                    <figure
                      key={o.file}
                      className={`overflow-hidden rounded-xl border-2 ${chosen ? 'border-accent-500' : 'border-slate-200'}`}
                    >
                      <div
                        className="aspect-video bg-cover bg-center"
                        style={{ backgroundImage: `url(${o.placeholder})` }}
                      >
                        <img src={publicUrl(o.file)} alt={o.alt} loading="lazy" className="h-full w-full object-cover" />
                      </div>
                      <figcaption className="space-y-0.5 p-3 text-xs text-slate-600">
                        <p className="flex items-center gap-1.5 font-mono font-semibold text-slate-900">
                          {chosen && <CheckCircle2 className="h-4 w-4 text-accent-500" aria-label="chosen" />}
                          {o.file.split('/').pop()} <span className="font-sans font-normal text-slate-500">· option {i + 1}</span>
                        </p>
                        <p>
                          {o.width}×{o.height} · {Math.round(o.bytes / 1024)} KB · q{o.quality}
                        </p>
                        <p className="line-clamp-2">{o.alt}</p>
                        <p>
                          📷{' '}
                          {o.sourceUrl ?? o.pexelsUrl ? (
                            <a className="underline" href={o.sourceUrl ?? o.pexelsUrl} target="_blank" rel="noreferrer">
                              {o.photographer} · {o.source ?? 'Pexels'}
                            </a>
                          ) : (
                            `${o.photographer} · ${o.source}`
                          )}{' '}
                          · {o.licence ?? 'Pexels License'}
                        </p>
                      </figcaption>
                    </figure>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
