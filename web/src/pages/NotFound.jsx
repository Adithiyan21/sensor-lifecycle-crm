import { Link } from 'react-router'
import { usePageMeta } from '../lib/usePageMeta.js'

export default function NotFound() {
  usePageMeta('Page not found')
  return (
    <section className="py-24">
      <div className="container-x max-w-xl text-center">
        <p className="text-sm font-semibold text-brand-600">404</p>
        <h1 className="mt-2 text-3xl font-bold text-brand-900">Page not found</h1>
        <p className="mt-3 text-slate-600">The page you're looking for doesn't exist.</p>
        <Link to="/" className="btn-primary mt-8">Back to Home</Link>
      </div>
    </section>
  )
}
