import { CTA_LABEL } from '../../config/site.js'
import { useState } from 'react'
import { Link } from 'react-router'
import { motion } from 'framer-motion'
import { ArrowRight, BellRing, ScanBarcode, ShieldCheck } from 'lucide-react'
import HeroBackground from './HeroBackground.jsx'
import ChromaKeyVideo from './ChromaKeyVideo.jsx'
import { publicUrl } from '../../lib/base.js'

const CHIPS = [
  { icon: ScanBarcode, label: 'Serial tracked' },
  { icon: BellRing, label: 'Expiry alerts' },
  { icon: ShieldCheck, label: 'Certified install' },
]

const fade = (d) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, delay: d, ease: [0.22, 1, 0.36, 1] },
})

export default function Hero() {
  const [carPlaying, setCarPlaying] = useState(false)

  return (
    <section className="relative isolate overflow-hidden border-b border-line bg-white">
      {/* crossfading photo background + white wash (same pattern as the Contact banner) */}
      <HeroBackground />

      <div className="container-x relative z-10 grid items-center gap-10 pb-16 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-20">
        <div>
          <motion.p {...fade(0)} className="chip border-sky bg-sky text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Tamil Nadu · Kerala
          </motion.p>
          <motion.h1
            {...fade(0.08)}
            className="h-display mt-6"
            style={{ fontSize: 'clamp(48px, 6.4vw, 88px)' }}
          >
            Smart Sensors.
            <br />
            <span className="text-primary">Tracked for Life.</span>
          </motion.h1>
          <motion.p {...fade(0.16)} className="mt-6 max-w-xl text-lg leading-relaxed">
            Temperature, pressure, gas-leak, parking, door and motion sensors — installed by certified technicians and
            tracked by serial number from day one until it's time to renew.
          </motion.p>
          <motion.div {...fade(0.24)} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/get-a-quote" className="btn-primary px-6 py-3.5 text-base">
              {CTA_LABEL} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/become-a-dealer" className="btn-outline px-6 py-3.5 text-base">
              Become a Dealer
            </Link>
          </motion.div>
          <motion.ul {...fade(0.32)} className="mt-8 flex flex-wrap gap-2" aria-label="Why Sensora">
            {CHIPS.map(({ icon: Icon, label }) => (
              <li key={label} className="chip py-1.5 shadow-sm">
                <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> {label}
              </li>
            ))}
          </motion.ul>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, delay: 0.2 }}
          className="relative h-[340px] sm:h-[440px] lg:h-[560px]"
        >
          <div className="absolute inset-0" role="img" aria-label="Rotating gold car with parking, motion, door and gas leak sensor callouts">
            <div className={`absolute inset-0 ${carPlaying ? 'hero-rotation-playing' : ''}`}>
              <ChromaKeyVideo src={publicUrl('/images/hero-car-rotation.mp4')} onPlay={() => setCarPlaying(true)} />
              <span className="hero-sensor-marker hero-pin-parking"><i className="hero-sensor-dot" /><i className="hero-sensor-leader" /><span className="hero-sensor-name">Parking Sensor</span></span>
              <span className="hero-sensor-marker hero-pin-motion"><i className="hero-sensor-dot" /><i className="hero-sensor-leader" /><span className="hero-sensor-name">Motion Sensor</span></span>
              <span className="hero-sensor-marker hero-pin-door"><i className="hero-sensor-dot" /><i className="hero-sensor-leader" /><span className="hero-sensor-name">Door Sensor</span></span>
              <span className="hero-sensor-marker hero-pin-gas"><i className="hero-sensor-dot" /><i className="hero-sensor-leader" /><span className="hero-sensor-name">Gas Leak Sensor</span></span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
