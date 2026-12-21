import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { AlertCircle, CheckCircle2, ClipboardList, Loader2, Package, UserRound } from 'lucide-react'
import { EMAIL_RE } from '../lib/validation.js'
import { CASE_FIELD_IDS, CASE_RECORD_TYPE, ORG_ID, SITE_URL, STATES, TERRITORIES_BY_STATE, W2C_URL } from '../config/salesforce.js'
import { publicUrl } from '../lib/base.js'
import ProductSelect, { productValueForCode } from './ProductSelect.jsx'

// SEN-15: Web-to-Case into the Sensora org; Case Type (Service / Renewal) drives Case Assignment.
const WEB_TO_CASE_URL = W2C_URL
const RETURN_URL = `${SITE_URL}/service-request`
const SUCCESS_TOKEN_KEY = 'sensora-w2c-return-token'
const ISSUE_CATEGORIES = [
  'Product Not Working',
  'Sensor Malfunction',
  'Physical Damage',
  'Installation Issue',
  'Connectivity Issue',
  'Incorrect Readings',
  'Maintenance Request',
  'Other',
]

const INITIAL = {
  name: '',
  email: '',
  phone: '',
  company: '',
  state: '',
  city: '',
  productName: '',
  productDetails: '',
  issueCategory: '',
  requestType: '',
  subject: '',
  problem: '',
}

function phoneIsValid(phone) {
  return /^(?:\+?91[\s-]?)?[6-9]\d{9}$/.test(phone.trim())
}

function Field({ id, label, required, error, className = '', children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-navy">
        {label}{required && <span className="ml-0.5 text-red-600" aria-hidden="true">*</span>}
      </label>
      {children}
      {error && <p id={`${id}-error`} className="mt-1 text-xs font-medium text-red-600" role="alert">{error}</p>}
    </div>
  )
}

function SectionHeading({ icon: Icon, title, description }) {
  return (
    <div className="mb-5 flex items-start gap-3 border-b border-line pb-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky text-primary">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span>
        <h2 className="text-lg font-bold">{title}</h2>
        <span className="mt-0.5 block text-sm text-body">{description}</span>
      </span>
    </div>
  )
}

export default function ServiceRequestForm() {
  const [searchParams] = useSearchParams()
  // ?product=<CODE> pre-selects that product
  const [values, setValues] = useState(() => {
    const serial = (searchParams.get('serial') || '').slice(0, 80)
    const renewal = searchParams.get('type') === 'renewal'
    const product = productValueForCode(searchParams.get('product'))
    const state = STATES.includes(searchParams.get('state')) ? searchParams.get('state') : ''
    const city = (TERRITORIES_BY_STATE[state] ?? []).includes(searchParams.get('city')) ? searchParams.get('city') : ''
    return {
      ...INITIAL,
      productName: product,
      state,
      city,
      requestType: renewal ? 'Renewal' : '',
      productDetails: serial ? `Serial number: ${serial}` : '',
      issueCategory: renewal ? 'Other' : '',
      subject: renewal ? `Renewal request${product ? ` – ${product.split(' – ')[0]}` : ''}${serial ? ` (${serial})` : ''}`.slice(0, 80) : '',
      problem: renewal ? 'I would like to renew this sensor.' : '',
    }
  })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const formRef = useRef(null)
  const returnToken = searchParams.get('request')
  const success = useMemo(() => {
    if (searchParams.get('submitted') !== '1' || !returnToken) return false
    try {
      const savedToken = window.sessionStorage.getItem(SUCCESS_TOKEN_KEY)
      if (!savedToken || savedToken !== returnToken) return false
      window.sessionStorage.removeItem(SUCCESS_TOKEN_KEY)
      return true
    } catch {
      return false
    }
  }, [returnToken, searchParams])

  const update = (key) => (event) => {
    setValues((current) => ({ ...current, [key]: event.target.value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const validate = () => {
    const next = {}
    const requiredFields = [
      ['name', 'Enter your contact name.'],
      ['email', 'Enter your email address.'],
      ['phone', 'Enter your phone number.'],
      ['state', 'Select your state.'],
      ['city', 'Select your city.'],
      ['requestType', 'Choose whether you need Service or Renewal.'],
      ['productName', 'Select the product.'],
      ['productDetails', 'Enter the product details.'],
      ['issueCategory', 'Select an issue category.'],
      ['subject', 'Enter an issue subject.'],
      ['problem', 'Describe the problem.'],
    ]
    for (const [key, message] of requiredFields) {
      if (!values[key].trim()) next[key] = message
    }
    if (values.email.trim() && !EMAIL_RE.test(values.email.trim())) next.email = 'Enter a valid email address.'
    if (values.phone.trim() && !phoneIsValid(values.phone.trim())) {
      next.phone = 'Enter a valid 10-digit phone number, optionally with +91.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (submittingRef.current) return // already sending: ignore further clicks / Enter presses
    if (!validate()) {
      const firstInvalid = event.currentTarget.querySelector('[aria-invalid="true"]')
      firstInvalid?.focus()
      return
    }

    const token = window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
    try {
      window.sessionStorage.setItem(SUCCESS_TOKEN_KEY, token)
    } catch {
      setErrors({ form: 'Your browser blocked the secure submission confirmation. Please enable session storage and try again.' })
      return
    }

    const form = formRef.current
    form.elements.retURL.value = `${RETURN_URL}?submitted=1&request=${encodeURIComponent(token)}`
    submittingRef.current = true
    setSubmitting(true)
    form.submit()
  }

  const description = [
    values.problem.trim(),
    '',
    'Service request details',
        `Company / Account name: ${values.company.trim() || 'Not provided'}`,
    `Location: ${values.city || '-'}, ${values.state || '-'}`,
    `Product name: ${values.productName.trim()}`,
    `Product details: ${values.productDetails.trim()}`,
    `Issue category: ${values.issueCategory}`,
  ].join('\n')

  const textProps = (key, extra = {}) => ({
    value: values[key],
    onChange: update(key),
    className: 'input',
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `${key}-error` : undefined,
    required: true,
    ...extra,
  })

  return (
    <section className="relative isolate min-h-[70vh] overflow-hidden py-10 sm:py-16">
      <div
        className="absolute inset-0 -z-10 bg-cover bg-center"
        style={{ backgroundImage: `url(${publicUrl('/images/hero-parking-2.webp')})` }}
        aria-hidden="true"
      />
      <video
        className="absolute inset-0 -z-10 hidden h-full w-full object-cover opacity-35 motion-safe:block motion-reduce:hidden"
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
        poster={publicUrl('/images/hero-parking-2.webp')}
        aria-hidden="true"
      >
        <source src={publicUrl('/images/hero-car-rotation.mp4')} type="video/mp4" />
      </video>
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-white/90 via-white/75 to-sky/90" aria-hidden="true" />
      <div className="absolute -right-24 top-10 -z-10 h-72 w-72 rounded-full bg-sky/70 blur-3xl" aria-hidden="true" />
      <div className="container-x relative z-10 max-w-5xl">
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <p className="eyebrow justify-center"><span className="h-px w-6 bg-primary" aria-hidden="true" /> Customer Support</p>
          <h1 className="h-display mt-3 text-4xl sm:text-5xl">Raise a Service Request</h1>
          <p className="mt-4 text-base leading-relaxed sm:text-lg">
            Tell us what happened and our service team will review your request.
          </p>
        </div>

        {success && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900" role="status">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div><p className="font-semibold">Thank you! Your request has been submitted.</p><p className="mt-1 text-sm">Our team will contact you soon using the details you provided.</p></div>
          </div>
        )}

        <form ref={formRef} action={WEB_TO_CASE_URL} method="POST" noValidate onSubmit={handleSubmit} className="card space-y-8 p-5 sm:p-8">
          <input type="hidden" name="orgid" value={ORG_ID} />
          <input type="hidden" name="recordType" value={CASE_RECORD_TYPE} />
          <input type="hidden" name={CASE_FIELD_IDS.state} value={values.state} />
          <input type="hidden" name={CASE_FIELD_IDS.city} value={values.city} />
          <input type="hidden" name="retURL" value={`${RETURN_URL}?submitted=1`} />
          <input type="hidden" name="origin" value="Web" />
          <input type="hidden" name="status" value="New" />
          <input type="hidden" name="description" value={description} />

          <section aria-labelledby="customer-heading">
            <SectionHeading icon={UserRound} title="Customer Information" description="How can we reach you about this issue?" />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="name" label="Contact Name" required error={errors.name}>
                <input id="name" name="name" type="text" maxLength={80} autoComplete="name" {...textProps('name')} />
              </Field>
              <Field id="email" label="Email Address" required error={errors.email}>
                <input id="email" name="email" type="email" maxLength={80} autoComplete="email" {...textProps('email')} />
              </Field>
              <Field id="phone" label="Phone Number" required error={errors.phone}>
                <input id="phone" name="phone" type="tel" maxLength={40} autoComplete="tel" {...textProps('phone')} />
              </Field>
              <Field id="company" label="Company / Account Name" error={errors.company}>
                <input id="company" name="company" type="text" maxLength={80} autoComplete="organization" {...textProps('company', { required: false })} />
              </Field>
              <Field id="state" label="State" required error={errors.state}>
                <select
                  id="state"
                  value={values.state}
                  onChange={(e) => {
                    const state = e.target.value
                    setValues((v) => ({ ...v, state, city: (TERRITORIES_BY_STATE[state] ?? []).includes(v.city) ? v.city : '' }))
                    setErrors((er) => ({ ...er, state: undefined }))
                  }}
                  className="input"
                  required
                  aria-invalid={Boolean(errors.state)}
                  aria-describedby={errors.state ? 'state-error' : undefined}
                >
                  <option value="">Select a state</option>
                  {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field id="city" label="City" required error={errors.city}>
                <select
                  id="city"
                  value={values.city}
                  onChange={update('city')}
                  className="input"
                  required
                  disabled={!values.state}
                  aria-invalid={Boolean(errors.city)}
                  aria-describedby={errors.city ? 'city-error' : undefined}
                >
                  <option value="">{values.state ? 'Select a city' : 'Choose a state first'}</option>
                  {(TERRITORIES_BY_STATE[values.state] ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
            </div>
          </section>

          <section aria-labelledby="product-heading">
            <SectionHeading icon={Package} title="Product Information" description="Identify the product connected to your request." />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="productName" label="Product Name" required error={errors.productName} className="sm:col-span-2">
                <ProductSelect
                  id="productName"
                  value={values.productName}
                  onChange={update('productName')}
                  error={errors.productName}
                  describedBy={errors.productName ? 'productName-error' : undefined}
                />
              </Field>
              <Field id="productDetails" label="Product Details" required error={errors.productDetails} className="sm:col-span-2">
                <textarea id="productDetails" rows={3} maxLength={2000} {...textProps('productDetails')} />
              </Field>
            </div>
          </section>

          <section aria-labelledby="issue-heading">
            <SectionHeading icon={ClipboardList} title="Issue Information" description="Describe the problem so we can route your request." />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="requestType" label="Request Type" required error={errors.requestType}>
                <select id="requestType" name="type" value={values.requestType} onChange={update('requestType')} className="input" aria-invalid={Boolean(errors.requestType)} aria-describedby={errors.requestType ? 'requestType-error' : undefined} required>
                  <option value="">Choose Service or Renewal</option>
                  <option value="Service">Service</option>
                  <option value="Renewal">Renewal</option>
                </select>
              </Field>              <Field id="issueCategory" label="Issue Category" required error={errors.issueCategory}>
                <select id="issueCategory" value={values.issueCategory} onChange={update('issueCategory')} className="input" aria-invalid={Boolean(errors.issueCategory)} aria-describedby={errors.issueCategory ? 'issueCategory-error' : undefined} required>
                  <option value="">Select an issue category</option>
                  {ISSUE_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </Field>
              <Field id="subject" label="Issue Subject" required error={errors.subject}>
                <input id="subject" name="subject" type="text" maxLength={80} {...textProps('subject')} />
              </Field>
              <Field id="problem" label="Detailed Problem Description" required error={errors.problem} className="sm:col-span-2">
                <textarea id="problem" rows={5} maxLength={32000} {...textProps('problem')} />
              </Field>
            </div>
          </section>

          {errors.form && <p className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{errors.form}</p>}

          <div className="border-t border-line pt-6">
            <button type="submit" className="btn-primary w-full py-3.5 text-base sm:w-auto sm:min-w-64" disabled={submitting} aria-busy={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {submitting ? 'Sending…' : 'Submit Service Request'}
            </button>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">Our service team will use these details to follow up on your request.</p>
          </div>
        </form>
      </div>
    </section>
  )
}
