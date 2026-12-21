import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { usePageMeta } from '../lib/usePageMeta.js'
import Hero from '../components/home/Hero.jsx'
import Industries from '../components/home/Industries.jsx'
import HowItWorks from '../components/home/HowItWorks.jsx'
import LiveNetwork from '../components/home/LiveNetwork.jsx'
import DealerBand from '../components/home/DealerBand.jsx'
import SensorCards from '../components/SensorCards.jsx'
import ExplorerSection from '../components/explorer/ExplorerSection.jsx'
import { SectionHeading } from '../components/Reveal.jsx'

export default function Home() {
  usePageMeta(
    null,
    'Smart sensors, tracked for life. Temperature, pressure, gas leak, car parking, door and motion sensors with serial-number tracking, expiry alerts and certified installation in Tamil Nadu and Kerala.',
  )

  return (
    <>
      <Hero />
      <Industries />

      <section className="section bg-white">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading eyebrow="Products" title="Our Sensors">
              Six sensors, one tracking platform. Hover a card to see it in 3D.
            </SectionHeading>
            <Link to="/products" className="btn-outline">
              All products <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-12">
            <SensorCards />
          </div>
        </div>
      </section>

      <div className="bg-mist">
        <ExplorerSection />
      </div>
      <HowItWorks />
      <LiveNetwork />
      <DealerBand />
    </>
  )
}
