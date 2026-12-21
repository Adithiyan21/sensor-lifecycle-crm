import { motion } from 'framer-motion'
import HeroBackground from './home/HeroBackground.jsx'

/** Page header. Pass `slides` (images.json slots) for a crossfading photo background, else blueprint grid. */
export default function PageHero({ eyebrow, title, children, slides }) {
  return (
    <section className={`relative isolate overflow-hidden border-b border-line ${slides ? 'bg-white' : 'blueprint'}`}>
      {slides ? (
        <HeroBackground slides={slides} wash="page" />
      ) : (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent to-white" aria-hidden="true" />
      )}
      <div className={`container-x relative z-10 ${slides ? 'py-20 sm:py-28' : 'py-14 sm:py-20'}`}>
        {eyebrow && (
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="eyebrow">
            <span className="h-px w-6 bg-primary" aria-hidden="true" /> {eyebrow}
          </motion.p>
        )}
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="h-display mt-3 text-4xl sm:text-5xl lg:text-6xl"
        >
          {title}
        </motion.h1>
        {children && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mt-5 max-w-2xl text-lg leading-relaxed">
            {children}
          </motion.div>
        )}
      </div>
    </section>
  )
}
