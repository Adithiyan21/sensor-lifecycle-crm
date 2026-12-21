import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Routes, Route, useLocation } from 'react-router'
import { MotionConfig } from 'framer-motion'
import Lenis from 'lenis'
import Header from './components/Header.jsx'
import Footer from './components/Footer.jsx'
import ProductModal from './components/ProductModal.jsx'
import Home from './pages/Home.jsx'
import Products from './pages/Products.jsx'
import FamilyPage from './pages/FamilyPage.jsx'
import GetAQuote from './pages/GetAQuote.jsx'
import ServiceRequest from './pages/ServiceRequest.jsx'
import BecomeADealer from './pages/BecomeADealer.jsx'
import Contact from './pages/Contact.jsx'
import ThankYou from './pages/ThankYou.jsx'
import NotFound from './pages/NotFound.jsx'
import Credits from './pages/Credits.jsx'
import ImageReview from './pages/ImageReview.jsx'
import RenderSensor from './pages/RenderSensor.jsx'
import Login from './pages/Login.jsx'
import MySensors from './pages/MySensors.jsx'
import { SiteContext, scrollToEl, scrollToY } from './lib/site.js'
import { useCan3D, useReducedMotion } from './lib/media.js'
import { LazyViewCanvas } from './components/three/lazy.js'

function useLenis(enabled) {
  useEffect(() => {
    if (!enabled) return undefined
    const lenis = new Lenis({ lerp: 0.12, smoothWheel: true })
    window.__lenis = lenis
    let raf = requestAnimationFrame(function loop(t) {
      lenis.raf(t)
      raf = requestAnimationFrame(loop)
    })
    return () => {
      cancelAnimationFrame(raf)
      lenis.destroy()
      window.__lenis = null
    }
  }, [enabled])
}

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    const el = hash && document.getElementById(decodeURIComponent(hash.slice(1)))
    if (el) scrollToEl(el)
    else scrollToY(0, true)
  }, [pathname, hash])
  return null
}

export default function App() {
  const reduced = useReducedMotion()
  const can3D = useCan3D()
  useLenis(!reduced)

  const [productCode, setProductCode] = useState(null)
  const [viewsWanted, setViewsWanted] = useState(false)
  const openProduct = useCallback((code) => setProductCode(code), [])
  const closeProduct = useCallback(() => setProductCode(null), [])
  const requestViews = useCallback(() => setViewsWanted(true), [])
  const site = useMemo(() => ({ openProduct, requestViews }), [openProduct, requestViews])

  return (
    <MotionConfig reducedMotion="user">
      <SiteContext.Provider value={site}>
        <div className="flex min-h-screen flex-col">
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2"
          >
            Skip to content
          </a>
          <ScrollToTop />
          <Header />
          <main id="main" className="flex-1">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/products" element={<Products />} />
              <Route path="/products/:slug" element={<FamilyPage />} />
              <Route path="/get-a-quote" element={<GetAQuote />} />
              <Route path="/service-request" element={<ServiceRequest />} />
              <Route path="/become-a-dealer" element={<BecomeADealer />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/thank-you" element={<ThankYou />} />
              <Route path="/login" element={<Login />} />
              <Route path="/my-sensors" element={<MySensors />} />
              <Route path="/credits" element={<Credits />} />
              <Route path="/image-review" element={<ImageReview />} /> {/* internal, not in nav */}
              <Route path="/render-sensor" element={<RenderSensor />} /> {/* internal, not in nav */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
          <Footer />
        </div>
        <ProductModal code={productCode} onClose={closeProduct} />
        {/* one shared WebGL canvas for every sensor card (drei View), loaded only when a card asks for it */}
        {can3D && viewsWanted && (
          <Suspense fallback={null}>
            <LazyViewCanvas />
          </Suspense>
        )}
      </SiteContext.Provider>
    </MotionConfig>
  )
}
