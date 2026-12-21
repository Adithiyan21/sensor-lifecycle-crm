// Generates clean product illustrations into public/images/<CODE>.svg.
// Replace any of them with a real photo of the same name (.svg) or update the panel to use .jpg.
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const out = fileURLToPath(new URL('../public/images/', import.meta.url))
mkdirSync(out, { recursive: true })

const frame = (code, color, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" role="img" aria-label="${code}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0f5fc"/><stop offset="1" stop-color="#dbe7f7"/></linearGradient>
    <linearGradient id="shell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e2e8f0"/></linearGradient>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#0a2a55" flood-opacity=".18"/></filter>
  </defs>
  <rect width="400" height="260" fill="url(#bg)"/>
  <g filter="url(#sh)">${body}</g>
  <text x="20" y="242" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="700" fill="#0d3a75">${code}</text>
  <circle cx="372" cy="236" r="7" fill="${color}"/>
</svg>
`

const items = {
  TS200: ['#f97316', `
    <rect x="140" y="50" width="120" height="150" rx="18" fill="url(#shell)" stroke="#cbd5e1"/>
    <rect x="158" y="72" width="84" height="48" rx="6" fill="#0a2a55"/>
    <text x="200" y="104" text-anchor="middle" font-family="Consolas, monospace" font-size="22" fill="#fbbf24">3.8°C</text>
    <circle cx="200" cy="160" r="14" fill="#f97316"/>
    <rect x="262" y="120" width="70" height="8" rx="4" fill="#94a3b8"/>`],
  PS300: ['#06b6d4', `
    <rect x="186" y="170" width="28" height="50" fill="#94a3b8"/>
    <circle cx="200" cy="112" r="72" fill="url(#shell)" stroke="#cbd5e1" stroke-width="3"/>
    <circle cx="200" cy="112" r="58" fill="#f8fafc" stroke="#06b6d4" stroke-width="4"/>
    <path d="M152 140 A58 58 0 1 1 248 140" fill="none" stroke="#cbd5e1" stroke-width="6" stroke-dasharray="3 9"/>
    <line x1="200" y1="112" x2="232" y2="78" stroke="#0a2a55" stroke-width="5" stroke-linecap="round"/>
    <circle cx="200" cy="112" r="7" fill="#0a2a55"/>`],
  GL100: ['#ef4444', `
    <circle cx="200" cy="118" r="80" fill="url(#shell)" stroke="#cbd5e1" stroke-width="3"/>
    <circle cx="200" cy="118" r="52" fill="#f1f5f9" stroke="#e2e8f0"/>
    ${[0, 1, 2, 3, 4].map((i) => `<rect x="${166 + i * 15}" y="96" width="7" height="44" rx="3.5" fill="#94a3b8"/>`).join('')}
    <circle cx="246" cy="66" r="8" fill="#ef4444"/>`],
  CS100: ['#22c55e', `
    <rect x="110" y="80" width="180" height="90" rx="16" fill="url(#shell)" stroke="#cbd5e1"/>
    <circle cx="165" cy="125" r="26" fill="#334155"/><circle cx="165" cy="125" r="14" fill="#64748b"/>
    <circle cx="235" cy="125" r="26" fill="#334155"/><circle cx="235" cy="125" r="14" fill="#64748b"/>
    <circle cx="200" cy="96" r="6" fill="#22c55e"/>`],
  DS100: ['#eab308', `
    <rect x="96" y="80" width="120" height="100" rx="12" fill="url(#shell)" stroke="#cbd5e1"/>
    <rect x="232" y="96" width="72" height="68" rx="10" fill="url(#shell)" stroke="#cbd5e1"/>
    <circle cx="156" cy="110" r="6" fill="#eab308"/>
    <path d="M222 130 h4" stroke="#94a3b8" stroke-width="4"/>`],
  MS100: ['#a855f7', `
    <rect x="130" y="70" width="140" height="130" rx="18" fill="url(#shell)" stroke="#cbd5e1"/>
    <path d="M150 140 a50 50 0 0 1 100 0 z" fill="#e9d5ff" stroke="#c4b5fd"/>
    ${[0, 1, 2].map((i) => `<path d="M${160 + i * 4} 140 a${40 - i * 4} ${40 - i * 4} 0 0 1 ${80 - i * 8} 0" fill="none" stroke="#a855f7" stroke-opacity=".35"/>`).join('')}
    <circle cx="200" cy="175" r="6" fill="#a855f7"/>`],
}

for (const [code, [color, body]] of Object.entries(items)) {
  writeFileSync(`${out}${code}.svg`, frame(code, color, body))
}
console.log(`Wrote ${Object.keys(items).length} images to public/images/`)
