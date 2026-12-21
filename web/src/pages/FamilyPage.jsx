import { Link, NavLink, useParams } from 'react-router'
import { ArrowLeft, ArrowRight, CalendarClock, ChevronRight, MessageCircleQuestion, Wrench } from 'lucide-react'
import Reveal from '../components/Reveal.jsx'
import { useSite } from '../lib/site.js'
import { usePageMeta } from '../lib/usePageMeta.js'
import { CTA_LABEL } from '../config/site.js'
import { FAMILIES, familyHref, getFamily, inr, productPhoto, productsOf, quoteHref } from '../lib/catalogue.js'
import Photo from '../components/Photo.jsx'

function ProductCard({ p, index }) {
  const { openProduct } = useSite()
  return (
    <Reveal delay={(index % 3) * 0.06} as="article" className="card-lift group flex flex-col overflow-hidden" id={p.code}>
      <div className="p-3 pb-0">
        <Photo
          slot={productPhoto(p.code)}
          alt={`${p.name} (${p.code})`}
          className="aspect-video w-full"
          rounded="rounded-xl"
          zoom
          sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
        />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <span className="self-start rounded-md bg-navy px-2 py-0.5 font-mono text-xs font-semibold text-white">{p.code}</span>
        <h2 className="mt-3 text-lg font-bold">{p.name}</h2>
        <p className="mt-1 text-sm leading-relaxed">{p.description}</p>
        <ul className="mt-4 space-y-1.5 text-sm">
          <li className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" /> {p.validityMonths} months validity
          </li>
          <li className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-primary" aria-hidden="true" /> {p.installationIncluded ? 'Installation included' : 'Self-install'}
          </li>
        </ul>
        <p className="mt-4 border-t border-line pt-4">
          <span className="font-display text-2xl font-bold text-navy">₹{inr(p.standardPrice)}</span>
          <span className="ml-1.5 text-xs">+ GST</span>
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={() => openProduct(p.code)} className="btn-outline flex-1 py-2.5">
            Details
          </button>
          <Link to={quoteHref(p.code)} className="btn-primary flex-1 py-2.5">
            {CTA_LABEL}
          </Link>
        </div>
      </div>
    </Reveal>
  )
}

function FamilyChips({ active }) {
  return (
    <nav aria-label="Product families" className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0" data-lenis-prevent>
      <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        {FAMILIES.map((f) => (
          <li key={f.slug}>
            <NavLink
              to={familyHref(f.slug)}
              aria-current={f.slug === active ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                f.slug === active ? 'border-primary bg-primary text-white' : 'border-line bg-white text-navy hover:border-primary hover:text-primary'
              }`}
            >
              {f.name}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default function FamilyPage() {
  const { slug } = useParams()
  const family = getFamily(slug)
  const items = family ? productsOf(family.slug) : []
  usePageMeta(
    family ? `${family.name} Sensors` : 'Family not found',
    family
      ? `${family.productCount} ${family.name.toLowerCase()} sensors from Sensora Technologies — ${family.tagline} From ₹${inr(family.priceFrom)} + GST, ${family.validityRange} validity.`
      : 'This product family could not be found.',
  )

  if (!family) {
    return (
      <section className="blueprint py-24">
        <div className="container-x max-w-xl text-center">
          <p className="eyebrow justify-center">Products</p>
          <h1 className="h-display mt-3 text-4xl">Family not found</h1>
          <p className="mt-4">We couldn't find a product family called “{slug}”. It may have moved or been renamed.</p>
          <Link to="/products" className="btn-primary mt-8">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Browse all families
          </Link>
        </div>
      </section>
    )
  }

  return (
    <>
      <section className="blueprint relative border-b border-line">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent to-white" aria-hidden="true" />
        <div className="container-x relative py-10 sm:py-14">
          <nav aria-label="Breadcrumb" className="text-sm">
            <ol className="flex flex-wrap items-center gap-1 text-body">
              <li><Link className="hover:text-primary" to="/">Home</Link></li>
              <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
              <li><Link className="hover:text-primary" to="/products">Products</Link></li>
              <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
              <li aria-current="page" className="font-semibold text-navy">{family.name}</li>
            </ol>
          </nav>
          <h1 className="h-display mt-5 text-4xl sm:text-5xl lg:text-6xl">{family.name} Sensors</h1>
          <p className="mt-4 max-w-2xl text-lg">{family.tagline}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="chip border-sky bg-sky text-primary">{family.productCount} products</span>
            <span className="chip">{family.validityRange} validity</span>
            <span className="chip">from ₹{inr(family.priceFrom)} + GST</span>
          </div>
          <div className="mt-8">
            <FamilyChips active={family.slug} />
          </div>
        </div>
      </section>

      <section className="section bg-white pt-12">
        <div className="container-x">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p, i) => (
              <ProductCard key={p.code} p={p} index={i} />
            ))}
          </div>
          <p className="mt-6 text-xs">Standard prices in Indian Rupees, excluding GST. Final price depends on quantity and site requirements.</p>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl bg-mist p-6 sm:flex-row sm:items-center">
            <p className="flex items-center gap-3 text-navy">
              <MessageCircleQuestion className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
              <span>
                <span className="font-semibold">Need help choosing?</span> Talk to our team.
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Link to="/contact" className="btn-primary">
                Talk to our team <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/products" className="btn-outline">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to all families
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
