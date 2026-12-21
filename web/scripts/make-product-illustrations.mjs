// Generates src/assets/products/<CODE>.svg — one blueprint-style line illustration per catalogue product.
// Navy #0B2545 2px strokes, light-blue #DCE9F9 fills, blue #1769E0 accent, #F1F7FE background, 16:9.
//   node scripts/make-product-illustrations.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const NAVY = '#0B2545'
const FILL = '#DCE9F9'
const BLUE = '#1769E0'
const BG = '#F1F7FE'
const W = 640
const H = 360
const S = `stroke="${NAVY}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`

const outDir = fileURLToPath(new URL('../src/assets/products/', import.meta.url))
const catalogue = JSON.parse(readFileSync(fileURLToPath(new URL('../src/data/catalogue.json', import.meta.url)), 'utf8'))

/* ───────── primitives ───────── */
// default stroke style; any attribute given in `extra` replaces the default of the same name
const attrs = (extra = '') => {
  const keys = [...extra.matchAll(/([a-z-]+)=/g)].map((m) => m[1])
  return [...S.split(' ').filter((a) => !keys.includes(a.split('=')[0])), extra].join(' ')
}
const rect = (x, y, w, h, r = 4, fill = FILL, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${attrs(extra)}/>`
const circle = (cx, cy, r, fill = FILL, extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${attrs(extra)}/>`
const line = (x1, y1, x2, y2, extra = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${attrs(extra)}/>`
const path = (d, fill = 'none', extra = '') => `<path d="${d}" fill="${fill}" ${attrs(extra)}/>`
const text = (x, y, t, size = 12, fill = NAVY, weight = 700, anchor = 'middle') =>
  `<text x="${x}" y="${y}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" letter-spacing="0.5">${t}</text>`
const threads = (x, y, w, h, n = 6) =>
  rect(x, y, w, h, 2) + Array.from({ length: n }, (_, i) => line(x + 2, y + ((i + 1) * h) / (n + 1) + 3, x + w - 2, y + ((i + 1) * h) / (n + 1) - 3)).join('')
const hexNut = (cx, y, w = 74, h = 22) => rect(cx - w / 2, y, w, h, 3) + line(cx - w / 6, y + 2, cx - w / 6, y + h - 2) + line(cx + w / 6, y + 2, cx + w / 6, y + h - 2)
const waves = (cx, cy, n = 3, r0 = 14, dir = 'up') =>
  Array.from({ length: n }, (_, i) => {
    const r = r0 + i * 10
    return dir === 'up'
      ? `<path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="${BLUE}" stroke-width="2.5" stroke-linecap="round" opacity="${1 - i * 0.25}"/>`
      : `<path d="M${cx} ${cy - r} A${r} ${r} 0 0 1 ${cx} ${cy + r}" fill="none" stroke="${BLUE}" stroke-width="2.5" stroke-linecap="round" opacity="${1 - i * 0.25}"/>`
  }).join('')
const cableTo = (d, plug) => path(d, 'none', 'stroke-width="3"') + plug
const plugAt = (x, y) => rect(x, y - 9, 26, 18, 3, NAVY) + rect(x + 26, y - 5, 8, 10, 1, FILL)
const ledDot = (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="${BLUE}"/>`
const screen = (x, y, w, h, label) => rect(x, y, w, h, 4, NAVY) + (label ? text(x + w / 2, y + h / 2 + 5, label, 13, '#E0EDFF') : '')
const ventGrid = (x, y, cols, rows, gap = 11) =>
  Array.from({ length: cols * rows }, (_, i) => `<circle cx="${x + (i % cols) * gap}" cy="${y + Math.floor(i / cols) * gap}" r="2.4" fill="${NAVY}"/>`).join('')

/* ───────── device shapes ───────── */
// threaded industrial probe (temperature / pressure / engine temp)
function probe({ stem = 90, tip = 'round', head = 'cap', threadFill = FILL, display, ports, wide } = {}) {
  const cx = 320
  let s = ''
  const capW = wide ? 70 : 52
  if (head === 'cap') s += rect(cx - capW / 2, 54, capW, 40, 8) + rect(cx - 14, 44, 28, 12, 3, NAVY)
  if (display) s += screen(cx - 26, 62, 52, 22, display)
  s += hexNut(cx, 96, wide ? 96 : 78)
  if (ports) s += rect(cx - 82, 104, 30, 26, 3) + rect(cx + 52, 104, 30, 26, 3)
  s += threads(cx - 20, 120, 40, 36).replace(/fill="#DCE9F9"/, `fill="${threadFill}"`)
  s += rect(cx - 7, 156, 14, stem, 3)
  if (tip === 'round') s += circle(cx, 158 + stem, 9)
  if (tip === 'flat') s += rect(cx - 10, 152 + stem, 20, 10, 2)
  s += `<rect x="${cx - 7}" y="${150 + stem - 20}" width="14" height="10" fill="${BLUE}" opacity="0.85"/>`
  return s
}
// wall/handheld electronic box (gas detector, IR/wireless temperature, PIR)
function box({ label, vents, lens, antenna, wavesSide, dome, microwave, w = 128, h = 168 }) {
  const x = 320 - w / 2
  const y = 92
  let s = rect(x, y, w, h, 16) + rect(x + 10, y + 10, w - 20, h - 20, 10, '#EEF5FD')
  if (label) s += screen(x + 26, y + 22, w - 52, 30, label)
  if (vents) s += ventGrid(x + 28, y + 76, 7, 5)
  if (lens) s += circle(320, y + 110, 30, NAVY) + circle(320, y + 110, 15, BLUE) + circle(314, y + 104, 4, '#E0EDFF', 'stroke="none"')
  if (dome) {
    s += path(`M${320 - 36} ${y + 128} A36 36 0 0 1 ${320 + 36} ${y + 128} Z`, '#E7EEF8')
    for (let i = 1; i <= 3; i++) s += path(`M${320 - 36 + i * 9} ${y + 128} A${36 - i * 9} ${36 - i * 9} 0 0 1 ${320 + 36 - i * 9} ${y + 128}`, 'none', 'stroke-width="1.4"')
    s += line(284, y + 128, 356, y + 128)
  }
  if (microwave) s += waves(320, y + 78, 3, 16)
  if (antenna) s += line(x + w - 22, y, x + w + 10, y - 44, 'stroke-width="3"') + `<circle cx="${x + w + 10}" cy="${y - 44}" r="4" fill="${BLUE}"/>`
  if (wavesSide) s += waves(x + w + 34, y + 40, 3, 10, 'right')
  s += ledDot(x + w - 24, y + h - 22)
  return s
}
// round puck (ultrasonic parking / level transducer face)
function puck({ cable, wifi, stalk, y = 180 }) {
  let s = ''
  if (stalk) s += hexNut(320, 70, 64) + threads(300, 92, 40, 30) + rect(306, 122, 28, 22, 3)
  s += `<ellipse cx="320" cy="${y}" rx="96" ry="62" fill="${FILL}" ${S}/>` + `<ellipse cx="320" cy="${y}" rx="72" ry="46" fill="#EEF5FD" ${S}/>`
  s += `<ellipse cx="320" cy="${y}" rx="36" ry="23" fill="${BLUE}" stroke="${NAVY}" stroke-width="2"/>`
  if (cable) s += cableTo(`M410 ${y + 14} C 450 ${y + 24}, 470 ${y + 40}, 490 ${y + 62}`, plugAt(486, y + 70))
  if (wifi) s += waves(470, 108, 3, 10)
  return s
}
function bumperStrip() {
  return rect(150, 196, 360, 26, 13) + line(170, 209, 490, 209, `stroke="${BLUE}" stroke-dasharray="10 8" stroke-width="2.5"`) + cableTo('M150 209 C 120 209, 110 170, 120 130', rect(104, 96, 34, 34, 6, NAVY)) + ledDot(121, 113)
}
function doorContact({ wireless, industrial }) {
  const bw = industrial ? 92 : 72
  const bh = industrial ? 168 : 140
  let s = rect(250 - bw / 2, 110, bw, bh, 8) + circle(250, 124, 4) + circle(250, 96 + bh, 4)
  s += rect(330, 130, industrial ? 40 : 30, bh - 40, 6) + ledDot(250, 160)
  s += line(310, 150, 324, 150, `stroke="${BLUE}" stroke-dasharray="3 4"`) + line(310, 200, 324, 200, `stroke="${BLUE}" stroke-dasharray="3 4"`)
  if (wireless) s += waves(420, 120, 3, 10)
  if (industrial) s += rect(218, 248, 64, 22, 3, NAVY) + text(250, 263, 'IP67', 11, '#E0EDFF')
  return s
}
function floatRod() {
  return hexNut(320, 66, 70) + threads(300, 88, 40, 30) + rect(314, 118, 12, 170, 3) + rect(286, 182, 68, 40, 18) + line(298, 202, 342, 202, `stroke="${BLUE}" stroke-width="3"`) + rect(306, 286, 28, 10, 3, NAVY)
}
function o2Sensor() {
  return probe({ stem: 70, head: 'cap' }) + cableTo('M346 66 C 400 40, 440 60, 460 80', plugAt(456, 88))
}
function wheelSpeed() {
  return rect(190, 166, 150, 44, 22) + rect(150, 174, 44, 28, 6) + circle(155, 188, 6, BLUE) + rect(300, 152, 26, 72, 4) + circle(313, 162, 4) + circle(313, 214, 4) + cableTo('M340 188 C 400 188, 420 120, 470 112', plugAt(466, 112))
}
function tyreValve() {
  return rect(200, 168, 170, 64, 20) + text(285, 206, 'TPMS', 14, NAVY) + rect(370, 186, 70, 28, 6) + threads(440, 182, 44, 36, 5) + rect(484, 190, 18, 20, 4, NAVY) + ledDot(222, 186)
}
function maf() {
  return rect(222, 108, 176, 156, 26) + circle(310, 186, 58, '#EEF5FD') + circle(310, 186, 42, NAVY) + circle(310, 186, 18, BLUE) + line(268, 186, 352, 186, 'stroke="#E0EDFF" stroke-width="2"') + rect(398, 150, 50, 72, 6, NAVY) + rect(448, 168, 14, 36, 2)
}
function throttle() {
  return circle(300, 186, 74) + circle(300, 186, 52, '#EEF5FD') + circle(300, 186, 26, NAVY) + rect(290, 176, 20, 20, 2, BLUE, 'stroke="none"') + rect(372, 164, 60, 44, 6, NAVY) + rect(432, 174, 14, 24, 2) + circle(250, 128, 6) + circle(350, 244, 6)
}
function crank() {
  return rect(170, 150, 56, 90, 8) + rect(186, 122, 24, 30, 4, NAVY) + circle(198, 252, 8, BLUE) + rect(226, 170, 40, 34, 6) + circle(246, 187, 6) + cableTo('M226 160 C 270 120, 380 110, 430 140', plugAt(426, 150))
}
function fuelFloat() {
  return rect(188, 118, 120, 74, 10) + circle(248, 155, 20, '#EEF5FD') + circle(248, 155, 6, BLUE) + path('M262 166 L 400 250', 'none', 'stroke-width="5"') + rect(390, 236, 76, 40, 20) + line(402, 256, 454, 256, `stroke="${BLUE}" stroke-width="3"`) + rect(170, 136, 18, 36, 3, NAVY)
}
function hygienicFlange({ variant }) {
  let s = rect(294, 52, 52, 54, 10) + rect(306, 42, 28, 12, 3, NAVY) + rect(302, 106, 36, 30, 4)
  s += `<ellipse cx="320" cy="146" rx="78" ry="14" fill="${FILL}" ${S}/>` + rect(242, 146, 156, 14, 3) + line(320, 160, 320, 160)
  s += rect(312, 160, 16, 90, 4) + circle(320, 254, 9)
  if (variant === 'cond') s += rect(302, 230, 36, 30, 4, NAVY) + line(312, 236, 312, 254, 'stroke="#E0EDFF"') + line(328, 236, 328, 254, 'stroke="#E0EDFF"')
  s += `<rect x="312" y="196" width="16" height="12" fill="${BLUE}" opacity="0.85"/>`
  return s
}
function inlinePipe({ label }) {
  return rect(150, 190, 340, 56, 6) + rect(130, 178, 26, 80, 4) + rect(484, 178, 26, 80, 4) + rect(258, 118, 124, 72, 10) + screen(276, 132, 88, 28, label) + rect(306, 190, 28, 10, 2, NAVY) + line(170, 218, 470, 218, `stroke="${BLUE}" stroke-dasharray="14 10" stroke-width="2.5"`)
}
function labElectrode({ variant }) {
  let s = rect(298, 40, 44, 50, 8, NAVY) + rect(292, 88, 56, 18, 4) + `<rect x="306" y="106" width="28" height="160" rx="10" fill="#EEF5FD" ${S}/>`
  s += line(320, 112, 320, 246, `stroke="${NAVY}" stroke-width="1.5"`)
  if (variant === 'ph') s += circle(320, 272, 16, FILL)
  if (variant === 'do') s += rect(304, 252, 32, 22, 6) + `<circle cx="320" cy="268" r="6" fill="${BLUE}"/>`
  if (variant === 'turb') s += rect(300, 236, 40, 38, 6) + rect(310, 246, 20, 18, 2, BLUE, 'stroke="none"')
  if (variant === 'cond') s += rect(302, 240, 36, 34, 6, NAVY) + line(313, 246, 313, 268, 'stroke="#E0EDFF" stroke-width="2.5"') + line(327, 246, 327, 268, 'stroke="#E0EDFF" stroke-width="2.5"')
  s += path('M342 60 C 380 60, 400 40, 430 40', 'none', 'stroke-width="3"') + rect(430, 30, 30, 20, 4, NAVY)
  return s
}

/* ───────── which drawing each product gets ───────── */
const DRAW = {
  TS200: () => probe({ stem: 96 }),
  TS300: () => box({ label: '°C', lens: true, w: 120, h: 168 }),
  TS400: () => box({ label: '24.6°', antenna: true, w: 120 }) + rect(296, 218, 48, 28, 4),
  TS500: () => probe({ stem: 132, tip: 'flat', wide: true }),
  PS300: () => probe({ stem: 0, tip: 'none', display: '0.00' }) + threads(300, 156, 40, 30),
  PS400: () => probe({ stem: 0, tip: 'none', wide: true }) + threads(300, 156, 40, 40) + rect(306, 196, 28, 14, 3, NAVY),
  PS500: () => probe({ stem: 0, tip: 'none', ports: true }) + threads(300, 156, 40, 30),
  PS600: () => probe({ stem: 0, tip: 'none', wide: true, head: 'cap' }) + threads(296, 156, 48, 46) + rect(304, 202, 32, 12, 3, BLUE),
  GL100: () => box({ label: 'LPG', vents: true }),
  GL200: () => box({ label: 'CH4', vents: true }),
  GL300: () => box({ label: 'CO', vents: true }),
  GL400: () => box({ label: 'GAS', vents: true, w: 150 }) + ledDot(268, 236) + ledDot(286, 236),
  CS100: () => puck({ cable: true }),
  CS200: () => bumperStrip(),
  CS300: () => puck({ wifi: true }),
  CS400: () => puck({}) + `<circle cx="398" cy="140" r="9" fill="#22c55e" stroke="${NAVY}" stroke-width="2"/>`,
  DS100: () => doorContact({}),
  DS200: () => doorContact({ wireless: true }),
  DS300: () => doorContact({ industrial: true }),
  MS100: () => box({ label: null, dome: true, w: 124, h: 164 }),
  MS200: () => box({ label: null, microwave: true, w: 124, h: 164 }) + rect(296, 200, 48, 26, 6, '#E7EEF8'),
  MS300: () => box({ label: 'DUAL', dome: true, w: 124, h: 164 }),
  LS100: () => floatRod(),
  LS200: () => puck({ stalk: true, y: 210 }),
  LS300: () => puck({ stalk: true, y: 210 }) + waves(320, 270, 3, 18).replace(/A/g, 'A'),
  AS100: () => o2Sensor(),
  AS200: () => wheelSpeed(),
  AS300: () => tyreValve(),
  AS400: () => maf(),
  BS100: () => throttle(),
  BS200: () => crank(),
  BS300: () => fuelFloat(),
  BS400: () => probe({ stem: 70, threadFill: '#F2D49B' }),
  FS100: () => hygienicFlange({ variant: 'ph' }),
  FS200: () => hygienicFlange({ variant: 'cond' }),
  FS300: () => inlinePipe({ label: 'BRIX' }),
  FS400: () => inlinePipe({ label: 'FLOW' }),
  LAB100: () => labElectrode({ variant: 'ph' }),
  LAB200: () => labElectrode({ variant: 'do' }),
  LAB300: () => labElectrode({ variant: 'turb' }),
  LAB400: () => labElectrode({ variant: 'cond' }),
}

function svg(product) {
  const grid = Array.from({ length: Math.ceil(W / 32) }, (_, i) => `<line x1="${i * 32}" y1="0" x2="${i * 32}" y2="${H}"/>`).join('') +
    Array.from({ length: Math.ceil(H / 32) }, (_, i) => `<line x1="0" y1="${i * 32}" x2="${W}" y2="${i * 32}"/>`).join('')
  const badgeW = 18 + product.code.length * 9
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${product.name} (${product.code}) illustration">
<rect width="${W}" height="${H}" fill="${BG}"/>
<g stroke="#DCE9F9" stroke-width="1" opacity="0.9">${grid}</g>
<ellipse cx="320" cy="312" rx="150" ry="10" fill="${NAVY}" opacity="0.06"/>
${DRAW[product.code]()}
<rect x="18" y="16" width="${badgeW}" height="24" rx="12" fill="${NAVY}"/>
${text(18 + badgeW / 2, 32, product.code, 12, '#FFFFFF')}
${text(20, 342, 'SENSORA', 11, NAVY, 700, 'start')}
${text(W - 20, 342, product.name, 11, '#475569', 500, 'end')}
</svg>
`
}

mkdirSync(outDir, { recursive: true })
let n = 0
for (const p of catalogue.products) {
  if (!DRAW[p.code]) throw new Error(`no drawing for ${p.code}`)
  writeFileSync(`${outDir}${p.code}.svg`, svg(p))
  n++
}
console.log(`Wrote ${n} illustrations to src/assets/products/`)
