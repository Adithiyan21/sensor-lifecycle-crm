// Pulls the active sensor product list (name, code, family only — no prices) from the Sensora
// sandbox into src/data/orgProducts.json. Used by the Service Request "Product Name" picklist.
// Runs automatically before every build (npm "prebuild"); run by hand with:  npm run sync:products
//
// If the org can't be reached (CLI not logged in, offline) and orgProducts.json already exists, the
// existing file is kept with a warning so builds still work. With no existing file the build fails.
import { execSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ORG = process.env.SF_ORG || 'Sensora'
const EXPECTED_ORG_ID = '00D000000000000AAA'
const OUT = fileURLToPath(new URL('../src/data/orgProducts.json', import.meta.url))
const FAMILIES = [
  'Temperature', 'Pressure', 'Gas Leak', 'Car Parking', 'Door', 'Motion',
  'Level', 'Car Sensors', 'Bike Sensors', 'Food Industry', 'Laboratory',
]

const sf = (args) =>
  JSON.parse(execSync(`sf ${args} --json`, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }))

function fail(message) {
  if (existsSync(OUT)) {
    console.warn(`[sync:products] WARNING: ${message} Keeping the existing src/data/orgProducts.json.`)
    process.exit(0)
  }
  console.error(`[sync:products] ${message} No src/data/orgProducts.json to fall back on. Stopping.`)
  process.exit(1)
}

let records
try {
  const orgId = sf(`org display -o ${ORG}`).result.id
  if (orgId !== EXPECTED_ORG_ID) {
    console.error(`[sync:products] Org ID ${orgId} does not match ${EXPECTED_ORG_ID}. Stopping.`)
    process.exit(1)
  }
  const soql =
    'SELECT Name, ProductCode, Family FROM Product2 WHERE IsActive = true AND Family IN (' +
    FAMILIES.map((f) => `'${f}'`).join(',') +
    ') ORDER BY Family, ProductCode'
  records = sf(`data query -o ${ORG} -q "${soql}"`).result.records
} catch (err) {
  fail(`Could not query org "${ORG}" (${err.message.split('\n')[0]}).`)
}

const products = records.map((r) => ({ name: r.Name, code: r.ProductCode, family: r.Family }))
const families = new Set(products.map((p) => p.family))
writeFileSync(OUT, JSON.stringify(products, null, 2) + '\n')
console.log(`[sync:products] Wrote ${products.length} products across ${families.size} families to src/data/orgProducts.json.`)
