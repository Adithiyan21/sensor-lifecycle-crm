import { Check } from 'lucide-react'
import Photo from './Photo.jsx'
import { motion } from 'framer-motion'
import HeroBackground from './home/HeroBackground.jsx'

/**
 * Photo panel on the left (light gradient + points), clean white form card on the right.
 * Pass `slides` (images.json slots) to crossfade several photos in the panel and, softly, behind the page.
 */
export default function FormLayout({ photoSlot, photoAlt, eyebrow, title, intro, points, slides, children }) {
  return (
    <section className={`relative isolate overflow-hidden ${slides ? 'bg-white' : 'blueprint'}`}>
      {slides ? (
        <HeroBackground slides={slides} wash="soft" indicators={false} />
      ) : (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/40 to-white" aria-hidden="true" />
      )}
      <div className="container-x relative z-10 grid gap-8 py-12 lg:grid-cols-[0.9fr_1.1fr] lg:py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-3xl lg:sticky lg:top-24 lg:h-[calc(100vh-8rem)] lg:min-h-[560px]"
        >
          {slides ? (
            <HeroBackground slides={slides} wash="none" indicators={false} />
          ) : (
            <Photo slot={photoSlot} alt={photoAlt} className="absolute inset-0 h-full w-full" rounded="rounded-3xl" priority sizes="(min-width: 1024px) 45vw, 100vw" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-white via-white/85 to-white/10" aria-hidden="true" />
          <div className="relative flex h-full min-h-[380px] flex-col justify-end p-7 sm:p-9">
            <p className="eyebrow">
              <span className="h-px w-6 bg-primary" aria-hidden="true" /> {eyebrow}
            </p>
            <h1 className="h-display mt-3 text-4xl sm:text-5xl">{title}</h1>
            <p className="mt-4 max-w-md text-lg leading-relaxed">{intro}</p>
            <ul className="mt-6 space-y-2.5">
              {points.map((p) => (
                <li key={p} className="flex items-start gap-2.5 text-sm font-medium text-navy">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="card p-6 sm:p-9"
        >
          {children}
        </motion.div>
      </div>
    </section>
  )
}
