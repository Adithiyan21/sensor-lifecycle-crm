export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const MOBILE_RE = /^\d{10}$/
// GSTIN: 2-digit state code, 10-char PAN, entity number, 'Z', checksum
export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

export const required = (v) => (Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== '')

/**
 * rules: { field: [[testFn, message], ...] }
 * returns { field: firstFailingMessage }
 */
export function validate(values, rules) {
  const errors = {}
  for (const [field, checks] of Object.entries(rules)) {
    for (const [test, message] of checks) {
      if (!test(values[field], values)) {
        errors[field] = message
        break
      }
    }
  }
  return errors
}
