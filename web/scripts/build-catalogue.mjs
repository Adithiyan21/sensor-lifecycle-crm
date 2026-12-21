// Builds src/data/catalogue.json — the single source for the product catalogue.
// Standard INR prices only (excl. GST). Dealer prices are deliberately NOT stored anywhere.
//
//   node scripts/build-catalogue.mjs                 (build + validate)
//   node scripts/build-catalogue.mjs --docx-xml <document.xml>   (also cross-check against the Word catalogue)

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// order | slug | name | tagline | leadSensorInterest (Salesforce Sensor_Interest__c value, or null)
const FAMILIES = `
1 | temperature | Temperature | Cold rooms, kitchens, boilers and process lines. | Temperature
2 | pressure | Pressure | Pipelines, pumps, hydraulics and high-pressure equipment. | Pressure
3 | gas-leak | Gas Leak | LPG, methane, carbon monoxide and multi-gas safety. | Gas Leak
4 | car-parking | Car Parking | Obstacle detection and smart bay occupancy. | Car Parking
5 | door | Door | Open/close status for doors, gates and shutters. | Door
6 | motion | Motion | PIR, microwave and dual-tech movement detection. | Motion
7 | level | Level | Tank and liquid level for water, fuel and process tanks. | null
8 | car-sensors | Car Sensors | Engine, wheel-speed, tyre-pressure and air-flow sensing for cars. | null
9 | bike-sensors | Bike Sensors | Throttle, crankshaft, fuel and engine sensing for motorcycles. | null
10 | food-industry | Food Industry | Hygienic pH, conductivity, Brix and flow sensing for food plants. | null
11 | laboratory | Laboratory | pH, dissolved oxygen, turbidity and conductivity for labs. | null`

// code | name | family slug | standard price ₹ | validity months | installation Y/N | description
// The first product of each family is its flagship.
const PRODUCTS = `
TS200 | Digital Temperature Sensor | temperature | 4500 | 12 | Y | Monitor process and storage temperatures.
TS300 | Infrared Temperature Sensor | temperature | 7500 | 12 | Y | Measure surface temperature without contact.
TS400 | Wireless Temperature Sensor | temperature | 9500 | 18 | Y | Transmit remote temperature readings.
TS500 | High Temperature Sensor | temperature | 12500 | 12 | Y | Monitor boilers and high-temperature processes.
PS300 | Digital Pressure Sensor | pressure | 6000 | 12 | Y | Monitor pressure in pipelines and machinery.
PS400 | Hydraulic Pressure Sensor | pressure | 8500 | 18 | Y | Measure hydraulic system pressure.
PS500 | Differential Pressure Sensor | pressure | 10500 | 18 | Y | Measure pressure difference across two points.
PS600 | High Pressure Sensor | pressure | 15000 | 12 | Y | Monitor high-pressure equipment.
GL100 | LPG Gas Leak Sensor | gas-leak | 3500 | 12 | Y | Detect LPG leakage in kitchens and facilities.
GL200 | Methane Gas Sensor | gas-leak | 6500 | 12 | Y | Detect methane in industrial environments.
GL300 | Carbon Monoxide Sensor | gas-leak | 8000 | 12 | Y | Monitor carbon monoxide concentration.
GL400 | Multi-Gas Detection Sensor | gas-leak | 18000 | 12 | Y | Monitor multiple target gases in facilities.
CS100 | Ultrasonic Parking Sensor | car-parking | 8000 | 24 | Y | Detect nearby obstacles during parking.
CS200 | Electromagnetic Parking Sensor | car-parking | 9000 | 24 | Y | Detect nearby obstacles using a bumper strip.
CS300 | Wireless Parking Sensor | car-parking | 12000 | 24 | Y | Relay parking obstacle information wirelessly.
CS400 | Smart Parking Detection Sensor | car-parking | 16000 | 36 | Y | Detect occupancy of parking spaces.
DS100 | Magnetic Door Sensor | door | 1500 | 24 | N | Detect opening and closing of doors.
DS200 | Wireless Door Sensor | door | 2500 | 24 | N | Send remote door-open or door-closed status.
DS300 | Industrial Door Sensor | door | 4500 | 36 | Y | Monitor industrial doors and shutters.
MS100 | PIR Motion Sensor | motion | 2500 | 24 | N | Detect movement through infrared changes.
MS200 | Microwave Motion Sensor | motion | 4500 | 24 | Y | Detect movement using microwave signals.
MS300 | Dual Technology Motion Sensor | motion | 7500 | 36 | Y | Combine PIR and microwave detection.
LS100 | Float Level Sensor | level | 3000 | 12 | Y | Detect liquid level using a float.
LS200 | Ultrasonic Level Sensor | level | 9500 | 24 | Y | Measure tank level without liquid contact.
LS300 | Radar Level Sensor | level | 22000 | 24 | Y | Measure tank level using radar signals.
AS100 | Oxygen Sensor | car-sensors | 4500 | 12 | Y | Measure oxygen in engine exhaust gases.
AS200 | ABS Wheel Speed Sensor | car-sensors | 5500 | 24 | Y | Monitor wheel speed for ABS control.
AS300 | Tyre Pressure Monitoring Sensor | car-sensors | 6500 | 24 | Y | Monitor vehicle tyre air pressure.
AS400 | Mass Air Flow Sensor | car-sensors | 8500 | 24 | Y | Measure air entering a vehicle engine.
BS100 | Throttle Position Sensor | bike-sensors | 2500 | 12 | Y | Detect motorcycle throttle position.
BS200 | Crankshaft Position Sensor | bike-sensors | 3500 | 12 | Y | Monitor crankshaft position and speed.
BS300 | Fuel Level Sensor | bike-sensors | 1800 | 24 | Y | Measure fuel level in the motorcycle tank.
BS400 | Engine Temperature Sensor | bike-sensors | 2000 | 12 | Y | Monitor motorcycle engine temperature.
FS100 | Food Grade pH Sensor | food-industry | 12000 | 12 | Y | Measure acidity during food and beverage processing.
FS200 | CIP Conductivity Sensor | food-industry | 18000 | 24 | Y | Monitor conductivity during CIP cleaning.
FS300 | Inline Brix Sensor | food-industry | 45000 | 24 | Y | Estimate soluble solids in juice and beverages.
FS400 | Hygienic Liquid Flow Sensor | food-industry | 28000 | 36 | Y | Measure liquid flow in hygienic pipelines.
LAB100 | Laboratory pH Sensor | laboratory | 5000 | 12 | N | Measure pH of laboratory samples.
LAB200 | Dissolved Oxygen Sensor | laboratory | 12500 | 12 | N | Measure dissolved oxygen in liquid samples.
LAB300 | Laboratory Turbidity Sensor | laboratory | 9500 | 12 | N | Measure cloudiness of liquid samples.
LAB400 | Electrical Conductivity Sensor | laboratory | 7500 | 12 | N | Measure electrical conductivity of laboratory solutions.`

const rows = (txt) => txt.trim().split('\n').map((l) => l.split('|').map((c) => c.trim()))
const fail = (msg) => {
  console.error('VALIDATION FAILED: ' + msg)
  process.exit(1)
}

const families = rows(FAMILIES).map(([order, slug, name, tagline, lead]) => ({
  order: Number(order),
  slug,
  name,
  tagline,
  leadSensorInterest: lead === 'null' ? null : lead,
}))

const seenFirst = new Set()
const products = rows(PRODUCTS).map(([code, name, family, price, validity, inst, description]) => {
  const flagship = !seenFirst.has(family)
  seenFirst.add(family)
  return {
    code,
    name,
    family,
    standardPrice: Number(price),
    validityMonths: Number(validity),
    installationIncluded: inst === 'Y',
    description,
    flagship,
  }
})

// ── validation ──
if (families.length !== 11) fail(`expected 11 families, got ${families.length}`)
if (products.length !== 41) fail(`expected 41 products, got ${products.length}`)
const codes = new Set(products.map((p) => p.code))
if (codes.size !== products.length) fail('duplicate product codes')
const slugs = new Set(families.map((f) => f.slug))
for (const p of products) {
  if (!slugs.has(p.family)) fail(`${p.code} has unknown family ${p.family}`)
  if (!(p.standardPrice > 0) || !(p.validityMonths > 0)) fail(`${p.code} has a bad price/validity`)
}
const SF_VALUES = ['Temperature', 'Pressure', 'Gas Leak', 'Car Parking', 'Door', 'Motion']
for (const f of families) if (f.leadSensorInterest && !SF_VALUES.includes(f.leadSensorInterest)) fail(`${f.slug} lead value not in Salesforce`)

// ── derived family fields ──
for (const f of families) {
  const ps = products.filter((p) => p.family === f.slug)
  if (!ps.length) fail(`${f.slug} has no products`)
  const v = ps.map((p) => p.validityMonths)
  const lo = Math.min(...v)
  const hi = Math.max(...v)
  f.productCount = ps.length
  f.priceFrom = Math.min(...ps.map((p) => p.standardPrice))
  f.validityRange = lo === hi ? `${lo} months` : `${lo}–${hi} months`
  f.flagship = ps.find((p) => p.flagship).code
}

// ── optional cross-check against the Word catalogue (standard price / validity / installation) ──
const i = process.argv.indexOf('--docx-xml')
if (i > 0) {
  const xml = readFileSync(process.argv[i + 1], 'utf8')
  const text = [...xml.matchAll(/<w:tr[ >].*?<\/w:tr>/gs)].map((r) => [...r[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(''))
  let checked = 0
  const mismatches = []
  for (const p of products) {
    const row = text.find((t) => new RegExp(`\\b${p.code}(?=[A-Z])`).test(t))
    if (!row) {
      mismatches.push(`${p.code}: not found in docx`)
      continue
    }
    const std = Number(row.match(/Standard:\s*INR\s*([\d,]+)/)?.[1]?.replace(/,/g, ''))
    const val = Number(row.match(/Validity:\s*(\d+)/)?.[1])
    const inst = row.match(/Installation:\s*(Yes|No)/)?.[1] === 'Yes'
    if (std !== p.standardPrice) mismatches.push(`${p.code}: price ${p.standardPrice} vs docx ${std}`)
    if (val !== p.validityMonths) mismatches.push(`${p.code}: validity ${p.validityMonths} vs docx ${val}`)
    if (inst !== p.installationIncluded) mismatches.push(`${p.code}: installation ${p.installationIncluded} vs docx ${inst}`)
    checked++
  }
  console.log(`docx cross-check: ${checked} products compared, ${mismatches.length} mismatch(es)`)
  mismatches.forEach((m) => console.log('  - ' + m))
}

const out = {
  currency: 'INR',
  priceNote: 'Standard prices, excluding GST',
  families: families.sort((a, b) => a.order - b.order),
  products,
}
writeFileSync(fileURLToPath(new URL('../src/data/catalogue.json', import.meta.url)), JSON.stringify(out, null, 2) + '\n')
console.log(`families: ${families.length} | products: ${products.length} | unique codes: ${codes.size}`)
console.table(families.map((f) => ({ order: f.order, slug: f.slug, products: f.productCount, from: f.priceFrom, validity: f.validityRange, flagship: f.flagship, salesforce: f.leadSensorInterest ?? '—' })))
