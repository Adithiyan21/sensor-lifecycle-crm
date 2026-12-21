import { motion } from 'framer-motion'

/** Fade-up on scroll into view (once). Respects prefers-reduced-motion via <MotionConfig reducedMotion="user">. */
export default function Reveal({ children, delay = 0, y = 28, className = '', as = 'div', ...rest }) {
  const Comp = motion[as] ?? motion.div
  return (
    <Comp
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -80px 0px' }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
      {...rest}
    >
      {children}
    </Comp>
  )
}

export function SectionHeading({ eyebrow, title, children, align = 'left', className = '' }) {
  const center = align === 'center'
  return (
    <Reveal className={`${center ? 'mx-auto text-center' : ''} max-w-3xl ${className}`}>
      {eyebrow && (
        <p className={`eyebrow ${center ? 'justify-center' : ''}`}>
          <span className="h-px w-6 bg-primary" aria-hidden="true" />
          {eyebrow}
        </p>
      )}
      <h2 className="mt-3 text-3xl font-bold sm:text-4xl lg:text-[44px] lg:leading-[1.1]">{title}</h2>
      {children && <p className="mt-4 text-lg leading-relaxed text-body">{children}</p>}
    </Reveal>
  )
}
