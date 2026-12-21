import { useId, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import ORG_PRODUCTS from '../data/orgProducts.json'
import { SENSOR_INTEREST } from '../config/salesforce.js'

export const NOT_SURE = "Not sure – I'll describe it below"

/** "Infrared Temperature Sensor TS300" -> "Infrared Temperature Sensor" (the code is shown in front). */
const displayName = (p) => p.name.replace(new RegExp(`\\s+${p.code}$`, 'i'), '').trim() || p.name

/** The value submitted for a product: "<CODE> – <Name>". */
export const productLabel = (p) => `${p.code} – ${displayName(p)}`

/** Look up a product by code (case-insensitive) and return its option value, or '' if unknown. */
export function productValueForCode(code) {
  if (!code) return ''
  const p = ORG_PRODUCTS.find((x) => x.code.toLowerCase() === code.trim().toLowerCase())
  return p ? productLabel(p) : ''
}

const familyRank = (f) => {
  const i = SENSOR_INTEREST.indexOf(f)
  return i === -1 ? SENSOR_INTEREST.length : i
}

const GROUPS = Object.entries(
  ORG_PRODUCTS.reduce((acc, p) => {
    ;(acc[p.family] ??= []).push({ ...p, label: productLabel(p) })
    return acc
  }, {}),
).sort(([a], [b]) => familyRank(a) - familyRank(b) || a.localeCompare(b))

export const PRODUCT_COUNT = ORG_PRODUCTS.length

/**
 * Required product picklist, grouped by family, with a type-to-filter box above it.
 * The native <select> keeps full keyboard and screen-reader support; the filter only narrows the options.
 */
export default function ProductSelect({ id, value, onChange, error, describedBy }) {
  const [query, setQuery] = useState('')
  const filterId = useId()
  const statusId = useId()

  const q = query.trim().toLowerCase()
  const groups = useMemo(() => {
    if (!q) return GROUPS
    return GROUPS.map(([family, items]) => [
      family,
      // keep the current selection visible so the select never shows a value that is not in the list
      items.filter((p) => p.label === value || `${p.label} ${family}`.toLowerCase().includes(q)),
    ]).filter(([, items]) => items.length)
  }, [q, value])
  const shown = groups.reduce((n, [, items]) => n + items.length, 0)

  return (
    <div>
      <label htmlFor={filterId} className="sr-only">Filter products by code, name or family</label>
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          id={filterId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Enter / ArrowDown jump to the list instead of submitting the form
            if (e.key === 'Enter' || e.key === 'ArrowDown') {
              e.preventDefault()
              document.getElementById(id)?.focus()
            }
          }}
          placeholder="Type to filter, e.g. TS300 or parking"
          className="input pl-9"
          aria-controls={id}
          aria-describedby={statusId}
          autoComplete="off"
        />
      </div>
      <p id={statusId} className="sr-only" aria-live="polite">
        {q ? `${shown} of ${PRODUCT_COUNT} products match.` : ''}
      </p>
      <select
        id={id}
        value={value}
        onChange={onChange}
        className="input"
        required
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      >
        <option value="">{q && shown === 0 ? 'No products match – clear the filter' : 'Select a product'}</option>
        {groups.map(([family, items]) => (
          <optgroup key={family} label={family}>
            {items.map((p) => (
              <option key={p.code} value={p.label}>{p.label}</option>
            ))}
          </optgroup>
        ))}
        <option value={NOT_SURE}>{NOT_SURE}</option>
      </select>
      {q && (
        <span className="mt-1 block text-xs text-slate-500" aria-hidden="true">
          Showing {shown} of {PRODUCT_COUNT} products.{' '}
          <button type="button" className="font-medium text-primary underline" onClick={() => setQuery('')}>Clear filter</button>
        </span>
      )}
    </div>
  )
}
