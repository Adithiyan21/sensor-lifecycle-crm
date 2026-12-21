import PageHero from '../components/PageHero.jsx'
import { PRODUCT_SLIDES } from '../components/home/HeroBackground.jsx'
import SensorCards from '../components/SensorCards.jsx'
import { usePageMeta } from '../lib/usePageMeta.js'

export default function Products() {
  usePageMeta(
    'Products',
    '41 smart sensors in 11 families from Sensora Technologies — temperature, pressure, gas leak, parking, door, motion, level, car, bike, food-industry and laboratory sensors. Standard prices, validity and installation.',
  )

  return (
    <>
      <PageHero eyebrow="Products" title="Sensors for every site" slides={PRODUCT_SLIDES}>
        41 sensors in 11 families — every one serial-number tracked, with a rated validity we remind you about before it
        expires. Open a family to see all its sensors and prices.
      </PageHero>
      <section className="section bg-white">
        <div className="container-x">
          <SensorCards />
          <p className="mt-10 text-xs">
            Prices are indicative starting prices in Indian Rupees and may vary with quantity and site requirements.
          </p>
        </div>
      </section>
    </>
  )
}
