import { Link } from 'react-router'
import { Clock, Mail, MapPin, Navigation, Phone } from 'lucide-react'
import Photo from '../components/Photo.jsx'
import Reveal from '../components/Reveal.jsx'
import { COMPANY, CTA_LABEL, SERVICE_AREAS } from '../config/site.js'
import { usePageMeta } from '../lib/usePageMeta.js'

export default function Contact() {
  usePageMeta(
    'Contact',
    'Contact Sensora Technologies. Service areas: Chennai, Coimbatore and Madurai in Tamil Nadu; Kochi and Thiruvananthapuram in Kerala.',
  )

  return (
    <>
      {/* soft photo banner */}
      <section className="relative overflow-hidden border-b border-line">
        <Photo slot="step-monitor" alt="" className="absolute inset-0 h-full w-full" rounded="rounded-none" priority sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white/90 to-white/50" aria-hidden="true" />
        <div className="container-x relative py-16 sm:py-24">
          <p className="eyebrow">
            <span className="h-px w-6 bg-primary" aria-hidden="true" /> Contact
          </p>
          <h1 className="h-display mt-3 text-4xl sm:text-6xl">Talk to Sensora</h1>
          <p className="mt-5 max-w-xl text-lg">Questions about a sensor, an installation or a dealership? We're happy to help.</p>
        </div>
      </section>

      <section className="section bg-mist">
        <div className="container-x grid gap-6 lg:grid-cols-3">
          <Reveal className="card-lift p-7">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky text-primary">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-xl font-bold">Address</h2>
            <address className="mt-2 not-italic leading-relaxed">
              {COMPANY.name}
              {COMPANY.address.map((line) => (
                <span key={line} className="block">{line}</span>
              ))}
            </address>
            <div className="mt-5 border-t border-line pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide">Service areas</h3>
              <div className="mt-2 space-y-2">
                {SERVICE_AREAS.map((a) => (
                  <p key={a.state} className="text-sm">
                    <span className="font-semibold text-navy">{a.state}:</span> {a.cities.join(', ')}
                  </p>
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.08} className="card-lift p-7">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky text-primary">
              <Phone className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-xl font-bold">Reach us</h2>
            <ul className="mt-3 space-y-3">
              <li>
                <a href={COMPANY.phoneHref} className="flex items-center gap-2 font-semibold text-navy hover:text-primary">
                  <Phone className="h-4 w-4 text-primary" aria-hidden="true" /> {COMPANY.phone}
                </a>
              </li>
              <li>
                <a href={`mailto:${COMPANY.email}`} className="flex items-center gap-2 font-semibold text-navy hover:text-primary">
                  <Mail className="h-4 w-4 text-primary" aria-hidden="true" /> {COMPANY.email}
                </a>
              </li>
              <li className="flex items-center gap-2 text-sm">
                <Clock className="h-4 w-4 text-primary" aria-hidden="true" /> {COMPANY.hours}
              </li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link to="/get-a-quote" className="btn-primary">{CTA_LABEL}</Link>
              <Link to="/become-a-dealer" className="btn-outline">Become a Dealer</Link>
            </div>
          </Reveal>

          <Reveal delay={0.16} className="card flex flex-col overflow-hidden">
            {/* live Google Map of the office (keyless embed) */}
            <div className="relative min-h-[320px] flex-1 bg-mist">
              <iframe
                title={`Map: ${COMPANY.name}, ${COMPANY.map.label}`}
                src={COMPANY.map.embedUrl}
                className="absolute inset-0 h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white p-4">
              <span className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>
                  <span className="block text-sm font-semibold text-navy">{COMPANY.map.label}</span>
                  <span className="block text-xs">Tamil Nadu – 600097</span>
                </span>
              </span>
              <span className="flex gap-2">
                <a href={COMPANY.map.openUrl} target="_blank" rel="noreferrer" className="btn-outline px-3 py-2 text-xs">
                  Open in Maps
                </a>
                <a href={COMPANY.map.directionsUrl} target="_blank" rel="noreferrer" className="btn-primary px-3 py-2 text-xs">
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" /> Directions
                </a>
              </span>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
