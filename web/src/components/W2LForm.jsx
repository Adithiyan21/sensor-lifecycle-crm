import { useRef, useState } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { W2L_URL, ORG_ID, LEAD_SOURCE, LEAD_RECORD_TYPES, DEBUG_EMAIL, returnUrl } from '../config/salesforce.js'

/**
 * A native HTML form that POSTs straight to Salesforce Web-to-Lead.
 * `onValidate` returns true to let the browser submit, false to block it.
 * Send the correct Lead record type with each public form.
 */
export default function W2LForm({ recordType = LEAD_RECORD_TYPES.customer, returnType, onValidate, submitLabel, children, debug = true, leadSource = LEAD_SOURCE }) {
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const configured = Boolean(W2L_URL)

  const handleSubmit = (e) => {
    if (submittingRef.current) {
      e.preventDefault()
      return
    }
    if (!configured || !onValidate()) {
      e.preventDefault()
      return
    }
    submittingRef.current = true
    setSubmitting(true) // the browser navigates to Salesforce, then back to retURL
  }

  return (
    <form action={W2L_URL || undefined} method="POST" noValidate onSubmit={handleSubmit} className="space-y-5">
      <input type="hidden" name="oid" value={ORG_ID} />
      <input type="hidden" name="recordType" value={recordType} />
      <input type="hidden" name="lead_source" value={leadSource} />
      {/* State & Country picklists are not enabled on Lead: state and country are sent as text */}
      <input type="hidden" name="country" value="India" />
      <input type="hidden" name="retURL" value={returnUrl(returnType)} />
      {debug && DEBUG_EMAIL && (
        <>
          <input type="hidden" name="debug" value="1" />
          <input type="hidden" name="debugEmail" value={DEBUG_EMAIL} />
        </>
      )}

      {children}

      {!configured && (
        <p className="flex items-start gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Form not connected yet: set VITE_W2L_URL in web/.env (manual step M3), then restart the dev server.
        </p>
      )}

      <button type="submit" className="btn-primary w-full py-3.5 text-base" disabled={submitting} aria-busy={submitting}>
        {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {submitting ? 'Sending…' : submitLabel}
      </button>
      <p className="text-xs text-slate-500">
        By submitting, you agree that Sensora Technologies may contact you about your enquiry.
      </p>
    </form>
  )
}
