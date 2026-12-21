import { createContext, useContext } from 'react'
import products from '../data/products.json'
import { PRODUCT_COPY } from '../data/productCopy.js'

export const SiteContext = createContext({ openProduct: () => {}, requestViews: () => {} })
export const useSite = () => useContext(SiteContext)

export const PRODUCTS = products.map((p) => ({ ...p, copy: PRODUCT_COPY[p.family] }))
export const PRODUCT_BY_CODE = Object.fromEntries(PRODUCTS.map((p) => [p.code, p]))

/** Smooth-scroll aware scroll helper (Lenis when active, native otherwise). */
export function scrollToY(y, immediate = false) {
  if (window.__lenis) window.__lenis.scrollTo(y, { immediate })
  else window.scrollTo({ top: y, behavior: immediate ? 'auto' : 'smooth' })
}
export function scrollToEl(el, offset = -96) {
  if (window.__lenis) window.__lenis.scrollTo(el, { offset, immediate: true })
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset })
}
