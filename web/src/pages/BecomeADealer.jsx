import { BadgePercent, GraduationCap, Megaphone, Truck } from 'lucide-react'
import FormLayout from '../components/FormLayout.jsx'
import { DEALER_SLIDES } from '../components/home/HeroBackground.jsx'
import DealerEnquiryForm from '../components/DealerEnquiryForm.jsx'
import Reveal from '../components/Reveal.jsx'
import { usePageMeta } from '../lib/usePageMeta.js'

const WHY = [
  { icon: BadgePercent, title: 'Healthy margins', text: 'Competitive dealer pricing across Sensora products.' },
  { icon: Megaphone, title: 'Regional opportunities', text: 'Build relationships with customers in your territory.' },
  { icon: GraduationCap, title: 'Training and certification', text: 'Get product and installation training for your team.' },
  { icon: Truck, title: 'Reliable supply', text: 'Access stock support and replenishment from our warehouse.' },
]

export default function BecomeADealer() {
  usePageMeta(
    'Become a Dealer',
    'Partner with Sensora Technologies and bring innovative sensing solutions to your region.',
  )

  return (
    <>
      <FormLayout
        photoSlot="dealer"
        photoAlt="Electronics shop owner"
        slides={DEALER_SLIDES}
        eyebrow="Dealer Partner Program"
        title="Become a Sensora Dealer"
        intro="Partner with Sensora Technologies and bring innovative sensing solutions to your region."
        points={WHY.map((item) => item.title)}
      >
        <DealerEnquiryForm />
      </FormLayout>

      <section className="section bg-mist">
        <div className="container-x">
          <h2 className="text-3xl font-bold">Why partner with us</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WHY.map(({ icon: Icon, title, text }, i) => (
              <Reveal key={title} delay={i * 0.06} className="card-lift p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky text-primary">
                  <Icon className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1 text-sm">{text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
