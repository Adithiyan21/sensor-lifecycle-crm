import { Link, useSearchParams } from 'react-router'
import { CheckCircle2 } from 'lucide-react'
import { usePageMeta } from '../lib/usePageMeta.js'

const MESSAGES = {
  customer: {
    title: 'Thank you for your enquiry!',
    body: 'Your enquiry has been submitted. Our sales team will contact you within 1 working day.',
  },
  dealer: {
    title: 'Thank you for your dealer application!',
    body: 'Your application has been submitted. Our dealer team will review your details and contact you soon.',
  },
  default: {
    title: 'Thank you!',
    body: 'Your details have been submitted. We will be in touch soon.',
  },
}

export default function ThankYou() {
  const [params] = useSearchParams()
  const msg = MESSAGES[params.get('type')] ?? MESSAGES.default
  usePageMeta('Thank You', 'Thank you for contacting Sensora Technologies.')

  return (
    <section className="py-20 sm:py-28">
      <div className="container-x max-w-2xl text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-green-600" strokeWidth={1.5} aria-hidden="true" />
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-brand-900 sm:text-4xl">{msg.title}</h1>
        <p className="mt-4 text-lg text-slate-600">{msg.body}</p>
        <div className="mt-10">
          <Link to="/" className="btn-primary">Back to Home</Link>
        </div>
      </div>
    </section>
  )
}
