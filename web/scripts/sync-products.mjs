// Pulls sensor products and their prices from the "Website Price Book" in the sandbox and updates:
//   src/data/catalogue.json  – all products (price + validity) and family summaries (from-price, validity range, count)
//   src/data/products.json   – the six flagship products used by the 3D explorer / product modal
// Re-run whenever prices change in Salesforce, then rebuild and redeploy the site:
//   npm run sync:products
// Descriptive copy (names, descriptions, taglines) stays in catalogue.json; Salesforce owns price and validity.
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ORG = process.env.SF_ORG || 'Sensora'
const EXPECTED_ORG_ID = '00D000000000000AAA'
const PRICE_BOOK = 'Website Price Book'

const sf = (args) => JSON.parse(execSync(`sf ${args} --json`, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }))

const orgInfo = sf(`org display -o ${ORG}`)
if (orgInfo.result.id !== EXPECTED_ORG_ID) {
  console.error(`Org ID ${orgInfo.result.id} does not match ${EXPECTED_ORG_ID}. Stopping.`)
  process.exit(1)
}

const soql =
  'SELECT UnitPrice, Product2.Name, Product2.ProductCode, Product2.Family, Product2.Validity_Months__c ' +
  'FROM PricebookEntry ' +
  `WHERE Pricebook2.Name = '${PRICE_BOOK}' AND IsActive = true AND Product2.IsActive = true`
const entries = sf(`data query -o ${ORG} -q "${soql}"`).result.records
const sfByCode = Object.fromEntries(entries.map((e) => [e.Product2.ProductCode, e]))

// ---- catalogue.json (all products) ----
const catPath = fileURLToPath(new URL('../src/data/catalogue.json', import.meta.url))
const cat = JSON.parse(readFileSync(catPath, 'utf8'))
const missing = []
for (const p of cat.products) {
  const e = sfByCode[p.code]
  if (!e) {
    missing.push(p.code)
    continue
  }
  p.standardPrice = e.UnitPrice
  if (e.Product2.Validity_Months__c != null) p.validityMonths = e.Product2.Validity_Months__c
}
if (missing.length) {
  console.error(`Not in ${PRICE_BOOK}: ${missing.join(', ')}. Add them in Salesforce, then re-run. Nothing written.`)
  process.exit(1)
}
const extra = Object.keys(sfByCode).filter((c) => !cat.products.some((p) => p.code === c))
if (extra.length) console.warn(`In ${PRICE_BOOK} but not on the site (needs copy in catalogue.json): ${extra.join(', ')}`)

for (const f of cat.families) {
  const ps = cat.products.filter((p) => p.family === f.slug)
  const v = ps.map((p) => p.validityMonths)
  const [lo, hi] = [Math.min(...v), Math.max(...v)]
  f.productCount = ps.length
  f.priceFrom = Math.min(...ps.map((p) => p.standardPrice))
  f.validityRange = lo === hi ? `${lo} months` : `${lo}–${hi} months`
}
cat.priceNote = `Website prices from Salesforce (${PRICE_BOOK}), excluding GST`
writeFileSync(catPath, JSON.stringify(cat, null, 2) + '\n')

// ---- products.json (six flagship products, original order) ----
const prodPath = fileURLToPath(new URL('../src/data/products.json', import.meta.url))
// requiresInstallation has no Salesforce field: keep the value already on the site.
const prevInstall = Object.fromEntries(JSON.parse(readFileSync(prodPath, 'utf8')).map((p) => [p.code, p.requiresInstallation]))
const FLAGSHIP_FAMILIES = ['Temperature', 'Pressure', 'Gas Leak', 'Car Parking', 'Door', 'Motion']
const flagshipCodes = cat.families.filter((f) => FLAGSHIP_FAMILIES.includes(f.leadSensorInterest)).map((f) => f.flagship)
const products = flagshipCodes
  .map((code) => sfByCode[code])
  .map((e) => ({
    name: e.Product2.Name,
    code: e.Product2.ProductCode,
    family: e.Product2.Family,
    validityMonths: e.Product2.Validity_Months__c,
    requiresInstallation: prevInstall[e.Product2.ProductCode] ?? Boolean(cat.products.find((p) => p.code === e.Product2.ProductCode)?.installationIncluded),
    price: e.UnitPrice,
  }))
  .sort((a, b) => FLAGSHIP_FAMILIES.indexOf(a.family) - FLAGSHIP_FAMILIES.indexOf(b.family))
writeFileSync(prodPath, JSON.stringify(products, null, 2) + '\n')

console.log(`Synced ${cat.products.length} products from ${PRICE_BOOK} (${products.length} flagship).`)
