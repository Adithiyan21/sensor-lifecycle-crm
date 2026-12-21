import PageHero from '../components/PageHero.jsx'
import { usedPhotoCredits } from '../lib/images.js'
import { publicUrl } from '../lib/base.js'
import { usePageMeta } from '../lib/usePageMeta.js'
import models from '../data/models.json'

export default function Credits() {
  usePageMeta('Photo credits', 'Credits for the photos and 3D models used on the Sensora Technologies website.')
  const photos = usedPhotoCredits()

  return (
    <>
      <PageHero eyebrow="Credits" title="Photo & model credits">
        Thank you to the photographers and artists whose work appears on this site.
      </PageHero>

      <section className="py-12">
        <div className="container-x max-w-4xl space-y-12">
          <div>
            <h2 className="text-xl font-bold text-brand-900">Photos</h2>
            <p className="mt-1 text-sm text-slate-600">
              Openly licensed photos found via{' '}
              <a className="text-brand-700 underline" href="https://openverse.org" target="_blank" rel="noreferrer">
                Openverse
              </a>{' '}
              (CC0, Public Domain and CC BY licences), plus our own product renders. Each photo is listed with its creator
              and licence.
            </p>
            {photos.length ? (
              <ul className="mt-5 divide-y divide-slate-200 rounded-xl border border-slate-200">
                {photos.map((p) => (
                  <li key={p.slot} className="flex items-center gap-4 p-3">
                    <img src={publicUrl(p.file)} alt="" loading="lazy" className="h-12 w-20 shrink-0 rounded object-cover" />
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="truncate text-slate-800">{p.alt}</p>
                      <p className="text-slate-500">
                        {p.source === 'In-house 3D render' ? 'Render' : 'Photo'} by{' '}
                        {p.photographerUrl ? (
                          <a className="text-brand-700 underline" href={p.photographerUrl} target="_blank" rel="noreferrer">
                            {p.photographer}
                          </a>
                        ) : (
                          p.photographer
                        )}
                        {(p.sourceUrl ?? p.pexelsUrl) && (
                          <>
                            {' · '}
                            <a className="text-brand-700 underline" href={p.sourceUrl ?? p.pexelsUrl} target="_blank" rel="noreferrer">
                              {p.source ?? 'Pexels'}
                            </a>
                          </>
                        )}
                        {' · '}
                        {p.licenceUrl ? (
                          <a className="text-brand-700 underline" href={p.licenceUrl} target="_blank" rel="noreferrer">
                            {p.licence}
                          </a>
                        ) : (
                          p.licence ?? 'Pexels License'
                        )}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-slate-500">No stock photos are in use yet.</p>
            )}
          </div>

          <div>
            <h2 className="text-xl font-bold text-brand-900">3D models</h2>
            <ul className="mt-5 divide-y divide-slate-200 rounded-xl border border-slate-200">
              {models.models.map((m) => (
                <li key={m.file} className="p-4 text-sm">
                  <p className="font-semibold text-slate-900">
                    {m.name} — {m.pack}
                  </p>
                  <p className="mt-0.5 text-slate-600">{m.usedFor}</p>
                  <p className="mt-1 text-slate-500">
                    By{' '}
                    <a className="text-brand-700 underline" href={m.authorUrl} target="_blank" rel="noreferrer">
                      {m.author}
                    </a>{' '}
                    ·{' '}
                    <a className="text-brand-700 underline" href={m.sourceUrl} target="_blank" rel="noreferrer">
                      source
                    </a>{' '}
                    · Licence:{' '}
                    <a className="text-brand-700 underline" href={m.licenceUrl} target="_blank" rel="noreferrer">
                      {m.licence}
                    </a>
                  </p>
                  {m.notes && <p className="mt-1 text-xs text-slate-400">{m.notes}</p>}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-slate-500">
              Other 3D elements (motorbike, building, sensors) are built in code by Sensora Technologies.
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
