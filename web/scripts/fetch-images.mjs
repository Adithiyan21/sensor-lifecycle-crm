// Downloads site photos and writes src/data/images.json.
//
//   npm run fetch:images                      (all slots)
//   npm run fetch:images -- hero-parking car  (only these slots)
//
// Source:
//   • Pexels   — if PEXELS_API_KEY is set in web/.env.local (key used only here, in Node; never bundled)
//   • Openverse — otherwise (no key). Only licences usable on a commercial site: CC0, Public Domain, CC BY.
//                 CC BY needs a credit — the /credits page shows creator + licence for every photo in use.
//
// For each slot it saves 3 landscape options to public/images/<slot>-1|2|3.webp
// (max 1920px, WebP q80, squeezed under 300 KB), 640/1024px copies for srcset
// (<slot>-<n>-640.webp …) and a 24px blurred placeholder (data URI).
// Re-running keeps the option you picked ("chosen") in images.json.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = new URL('../', import.meta.url)
const envFile = fileURLToPath(new URL('.env.local', root))
const outDir = fileURLToPath(new URL('public/images/', root))
const jsonPath = fileURLToPath(new URL('src/data/images.json', root))

// slot → [main query, …simpler fallbacks used if the main one returns too few usable photos]
export const SLOTS = {
  'hero-parking': ['bright modern underground parking garage', 'underground parking garage', 'parking garage'],
  car: ['white suv car parked', 'white suv', 'suv car'],
  bike: ['motorcycle parked street', 'parked motorcycle', 'motorcycle'],
  'sensor-temperature': ['digital temperature sensor', 'thermostat display', 'temperature controller', 'digital thermometer'],
  'sensor-pressure': ['industrial pressure gauge', 'pressure gauge', 'manometer'],
  'sensor-gasleak': ['gas detector alarm wall', 'carbon monoxide detector', 'smoke detector ceiling', 'smoke alarm'],
  'sensor-parking': ['parking sensor ceiling garage', 'parking garage sensor', 'parking space indicator'],
  'sensor-door': ['door magnetic contact sensor', 'door alarm sensor', 'security door', 'door lock'],
  'sensor-motion': ['motion sensor wall', 'security sensor', 'home security alarm', 'infrared sensor'],
  'industry-restaurant': ['commercial restaurant kitchen stainless', 'restaurant kitchen', 'commercial kitchen'],
  'industry-hotel': ['modern hotel lobby', 'hotel lobby', 'hotel reception'],
  'industry-hospital': ['hospital corridor clean', 'hospital corridor', 'hospital hallway'],
  'industry-coldstorage': ['cold storage warehouse', 'refrigerated warehouse', 'freezer room', 'warehouse shelves'],
  'industry-factory': ['factory production floor', 'factory floor', 'factory interior'],
  'industry-parking': ['parking lot cars aerial', 'parking lot aerial', 'parking lot'],
  'step-install': ['technician installing device on wall', 'electrician installing', 'technician at work'],
  'step-monitor': ['control room monitoring screens', 'control room', 'monitoring screens'],
  dealer: ['electronics shop owner', 'electronics shop', 'electronics store'],
  // real photos for the 5 newer product families
  'family-level': ['water tank level sensor', 'storage tank gauge', 'industrial storage tanks'],
  'family-car-sensors': ['car engine sensor', 'oxygen sensor car', 'car engine bay'],
  'family-bike-sensors': ['motorcycle engine closeup', 'motorbike engine', 'motorcycle engine'],
  'family-food-industry': ['food processing plant stainless steel', 'beverage production line', 'dairy processing plant'],
  'family-laboratory': ['laboratory ph meter', 'laboratory electrode beaker', 'laboratory equipment'],
  // Become a Dealer background
  'dealer-handshake': ['business handshake', 'handshake agreement', 'business partners'],
  'dealer-store': ['electronics store interior', 'hardware store shelves', 'shop counter'],
  'dealer-warehouse': ['warehouse boxes shelves', 'distribution warehouse', 'stock room'],
  'dealer-training': ['business team meeting', 'product training session', 'office meeting'],
}

const MAX_WIDTH = 1920
const MAX_BYTES = 300 * 1024
const PER_SLOT = 3
const SRCSET_WIDTHS = [640, 1024]
const MIN_WIDTH = 1000 // skip small originals
const UA = { 'User-Agent': 'image-fetch-script/1.0 (node)' }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/* ───────── providers: each returns normalised candidates ───────── */

async function searchPexels(key, query) {
  const url = new URL('https://api.pexels.com/v1/search')
  url.search = new URLSearchParams({ query, orientation: 'landscape', size: 'large', per_page: '8' })
  const r = await fetch(url, { headers: { Authorization: key } })
  if (r.status === 401) throw new Error('Pexels rejected the API key (401).')
  if (r.status === 429) throw new Error('Pexels rate limit reached (429). Try again later.')
  if (!r.ok) throw new Error(`Pexels search failed: HTTP ${r.status}`)
  return ((await r.json()).photos ?? []).map((p) => ({
    downloadUrl: p.src.original,
    alt: p.alt?.trim(),
    photographer: p.photographer,
    photographerUrl: p.photographer_url,
    sourceUrl: p.url,
    source: 'Pexels',
    licence: 'Pexels License',
    licenceUrl: 'https://www.pexels.com/license/',
  }))
}

const LICENCE_NAMES = { cc0: 'CC0', pdm: 'Public Domain', by: 'CC BY' }

async function searchOpenverse(query) {
  const url = new URL('https://api.openverse.org/v1/images/')
  url.search = new URLSearchParams({
    q: query,
    license: 'cc0,pdm,by', // commercial use allowed; no ShareAlike / NonCommercial / NoDerivs
    aspect_ratio: 'wide',
    size: 'large',
    mature: 'false',
    page_size: '20',
  })
  const r = await fetch(url, { headers: UA })
  if (r.status === 429) throw new Error('Openverse rate limit reached (429). Try again in a few minutes.')
  if (!r.ok) throw new Error(`Openverse search failed: HTTP ${r.status}`)
  return ((await r.json()).results ?? [])
    .filter((x) => !x.width || x.width >= MIN_WIDTH)
    .map((x) => ({
      downloadUrl: x.url,
      alt: x.title?.trim(),
      photographer: x.creator || 'Unknown creator',
      photographerUrl: x.creator_url || x.foreign_landing_url,
      sourceUrl: x.foreign_landing_url,
      source: `Openverse · ${x.source}`,
      licence: `${LICENCE_NAMES[x.license] ?? x.license.toUpperCase()}${x.license_version && x.license !== 'pdm' ? ` ${x.license_version}` : ''}`,
      licenceUrl: x.license_url,
    }))
}

/* ───────── image processing ───────── */

/** WebP ≤1920px, start at q80 and step down until it fits under 300 KB. */
async function encode(input) {
  let width = MAX_WIDTH
  for (let q = 80; ; q -= 5) {
    const buf = await sharp(input).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: q }).toBuffer()
    if (buf.length <= MAX_BYTES) return { buf, quality: q }
    if (q <= 55) {
      width = Math.round(width * 0.85) // still too big: shrink and retry
      q = 85
    }
  }
}

async function placeholder(input) {
  const buf = await sharp(input).resize({ width: 24 }).blur(1.2).webp({ quality: 40 }).toBuffer()
  return `data:image/webp;base64,${buf.toString('base64')}`
}

async function saveOption(slot, n, cand, fallbackAlt) {
  const res = await fetch(cand.downloadUrl, { headers: UA, signal: AbortSignal.timeout(60000) })
  if (!res.ok) throw new Error(`download HTTP ${res.status}`)
  const input = Buffer.from(await res.arrayBuffer())
  const meta0 = await sharp(input).metadata() // throws if it isn't an image
  if (meta0.width < MIN_WIDTH || meta0.width < meta0.height) throw new Error('too small or portrait')
  const { buf, quality } = await encode(input)
  const name = `${slot}-${n}.webp`
  writeFileSync(`${outDir}${name}`, buf)
  const meta = await sharp(buf).metadata()
  const srcset = []
  for (const w of SRCSET_WIDTHS.filter((w) => w < meta.width)) {
    const small = await sharp(buf).resize({ width: w }).webp({ quality: 78 }).toBuffer()
    const smallName = `${slot}-${n}-${w}.webp`
    writeFileSync(`${outDir}${smallName}`, small)
    srcset.push({ w, file: `/images/${smallName}` })
  }
  srcset.push({ w: meta.width, file: `/images/${name}` })
  return {
    file: `/images/${name}`,
    srcset,
    width: meta.width,
    height: meta.height,
    bytes: buf.length,
    quality,
    alt: cand.alt || fallbackAlt,
    photographer: cand.photographer,
    photographerUrl: cand.photographerUrl,
    sourceUrl: cand.sourceUrl,
    source: cand.source,
    licence: cand.licence,
    licenceUrl: cand.licenceUrl,
    placeholder: await placeholder(input),
  }
}

async function main() {
  if (existsSync(envFile)) process.loadEnvFile(envFile)
  const key = process.env.PEXELS_API_KEY?.trim()
  const provider = key ? 'Pexels' : 'Openverse'
  console.log(`Source: ${provider}${key ? '' : ' (no PEXELS_API_KEY found — using keyless, commercially-licensed Openverse photos)'}`)

  mkdirSync(outDir, { recursive: true })
  const existing = existsSync(jsonPath) ? JSON.parse(readFileSync(jsonPath, 'utf8')) : { slots: {} }
  existing.slots ??= {}
  const only = process.argv.slice(2)
  const slots = Object.entries(SLOTS).filter(([s]) => !only.length || only.includes(s))
  const summary = []

  for (const [slot, queries] of slots) {
    const options = []
    const seen = new Set()
    let usedQuery = queries[0]
    try {
      for (const q of queries) {
        if (options.length >= PER_SLOT) break
        const cands = key ? await searchPexels(key, q) : await searchOpenverse(q)
        if (!key) await sleep(3200) // Openverse anonymous limit ≈ 20 requests/min
        for (const c of cands) {
          if (options.length >= PER_SLOT) break
          const dedupe = `${c.photographer}|${(c.alt || '').slice(0, 30)}`
          if (seen.has(c.downloadUrl) || seen.has(dedupe)) continue
          seen.add(c.downloadUrl)
          seen.add(dedupe)
          try {
            options.push(await saveOption(slot, options.length + 1, c, q))
            usedQuery = options.length === 1 ? q : usedQuery
          } catch {
            /* unreachable host / not an image / too small — try the next one */
          }
        }
      }
      if (!options.length) throw new Error('no usable photos found')
      const prev = existing.slots[slot]?.chosen
      const chosen = prev && prev <= options.length ? prev : 1
      existing.slots[slot] = { query: usedQuery, chosen, options }
      const c = options[chosen - 1]
      summary.push({
        slot,
        chosen: c.file.split('/').pop(),
        options: options.length,
        size: `${Math.round(c.bytes / 1024)} KB`,
        dims: `${c.width}×${c.height}`,
        licence: c.licence,
        by: c.photographer.slice(0, 22),
      })
    } catch (e) {
      summary.push({ slot, chosen: '—', options: options.length, size: '', dims: '', licence: '', by: `ERROR: ${e.message}` })
      if (/401|429/.test(e.message)) break
    }
  }

  existing.source = key
    ? 'Pexels (https://www.pexels.com) — credit shown on /credits'
    : 'Openverse (https://openverse.org) — CC0 / Public Domain / CC BY; credit shown on /credits'
  existing.generated = new Date().toISOString()
  writeFileSync(jsonPath, JSON.stringify(existing, null, 2) + '\n')
  console.table(summary)
  console.log(`Wrote ${jsonPath.split(/[\\/]/).slice(-3).join('/')}`)
}

main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
