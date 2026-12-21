import { Link } from 'react-router'
import { Mail, MapPin, Phone } from 'lucide-react'
import Logo from './Logo.jsx'
import { FAMILIES, familyHref } from '../lib/catalogue.js'
import { COMPANY, CTA_LABEL, SERVICE_AREAS } from '../config/site.js'

const Col = ({ title, children }) => (
  <div>
    <h2 className="font-display text-sm font-semibold text-white">{title}</h2>
    <ul className="mt-4 space-y-2.5 text-sm">{children}</ul>
  </div>
)
const A = ({ to, children }) => (
  <li>
    <Link className="text-slate-300 transition-colors hover:text-white" to={to}>
      {children}
    </Link>
  </li>
)

export default function Footer() {
  return (
    <footer className="bg-navy text-slate-300">
      <div className="container-x grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-400">
            Smart sensors with serial-number tracking, expiry alerts and certified installation across Tamil Nadu and
            Kerala.
          </p>
        </div>

        <Col title="Company">
          <A to="/">Home</A>
          <A to="/become-a-dealer">Become a Dealer</A>
          <A to="/contact">Contact</A>
        </Col>

        <Col title="Products">
          {FAMILIES.map((f) => (
            <A key={f.slug} to={familyHref(f.slug)}>
              {f.name}
            </A>
          ))}
        </Col>

        <Col title="Support">
          <A to="/get-a-quote">{CTA_LABEL}</A>
          <A to="/service-request">Raise a Service Request</A>
          <li className="flex items-start gap-2">
            <Phone className="mt-0.5 h-4 w-4 shrink-0 text-sky" aria-hidden="true" />
            <a className="hover:text-white" href={COMPANY.phoneHref}>{COMPANY.phone}</a>
          </li>
          <li className="flex items-start gap-2">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-sky" aria-hidden="true" />
            <a className="hover:text-white" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
          </li>
          <li className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky" aria-hidden="true" />
            <span>{SERVICE_AREAS.map((a) => a.state).join(' · ')}</span>
          </li>
        </Col>

        <Col title="Legal">
          <A to="/credits">Photo credits</A>
        </Col>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-wrap justify-between gap-2 py-5 text-xs text-slate-400">
          <span>© {new Date().getFullYear()} {COMPANY.name}. All rights reserved.</span>
          <Link className="hover:text-white" to="/credits">Photo credits</Link>
        </div>
      </div>
    </footer>
  )
}
