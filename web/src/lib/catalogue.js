import data from '../data/catalogue.json'
import { PRODUCT_COPY } from '../data/productCopy.js'
import { PRODUCT_MODEL_TYPES } from '../data/productModelTypes.js'

// Single source for the catalogue (11 families, 41 products, standard prices only — never dealer prices).
// Product images are REAL photos from src/data/images.json (one photo slot per family).
const FAMILY_PHOTO = {
  temperature: 'sensor-temperature',
  pressure: 'sensor-pressure',
  'gas-leak': 'sensor-gasleak',
  'car-parking': 'sensor-parking',
  door: 'sensor-door',
  motion: 'sensor-motion',
  level: 'family-level',
  'car-sensors': 'family-car-sensors',
  'bike-sensors': 'family-bike-sensors',
  'food-industry': 'family-food-industry',
  laboratory: 'family-laboratory',
}

export const FAMILIES = [...data.families].sort((a, b) => a.order - b.order)
export const CATALOGUE = data.products
const BY_CODE = Object.fromEntries(CATALOGUE.map((p) => [p.code, p]))
const BY_SLUG = Object.fromEntries(FAMILIES.map((f) => [f.slug, f]))

export const getProduct = (code) => (code ? BY_CODE[String(code).toUpperCase()] : undefined)
export const getFamily = (slug) => BY_SLUG[slug]
export const familyOf = (code) => getFamily(getProduct(code)?.family)
export const productsOf = (slug) => CATALOGUE.filter((p) => p.family === slug)
/** images.json photo slot for a family / a product (products show their family's real photo). */
export const familyPhoto = (slug) => FAMILY_PHOTO[slug] ?? 'sensor-parking'
export const productPhoto = (code) => familyPhoto(getProduct(code)?.family)

/** Extra copy + 3D model type for the 6 original families (keyed by their Salesforce Sensor Interest value). */
export const familyCopy = (family) => (family?.leadSensorInterest ? PRODUCT_COPY[family.leadSensorInterest] : null)

/** 3D model type for a product (newer products: data/productModelTypes.js; original six: their family model), or null. */
export const productModel = (code) => familyCopy(familyOf(code))?.model ?? PRODUCT_MODEL_TYPES[code] ?? null
/** 3D model type shown for a family (its flagship's). */
export const familyModel = (family) => (family ? productModel(family.flagship) : null)

export const quoteHref = (code) => `/get-a-quote?product=${encodeURIComponent(code)}`
export const familyHref = (slug) => `/products/${slug}`
export const inr = (n) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n)
