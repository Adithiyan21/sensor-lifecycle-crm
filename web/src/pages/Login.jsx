import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AlertCircle, ArrowLeft, Check, Loader2, Lock, SearchX } from 'lucide-react'
import HeroBackground, { HERO_SLIDES } from '../components/home/HeroBackground.jsx'
import { usePageMeta } from '../lib/usePageMeta.js'
import { EMAIL_RE } from '../lib/validation.js'
import { EXPIRED_FLAG, requestCode, sendCode, setSession, usePortalSession, verifyCode } from '../lib/portal.js'

const CODE_LEN = 6
const MAX_ATTEMPTS = 5
const RESEND_AFTER = 30
const STEPS = ['Verify your details', 'Enter your code']

function Progress({ step }) {
  return (
    <ol className="mb-8 flex items-center gap-2" aria-label="Login progress">
      {STEPS.map((label, i) => {
        const n = i + 1
        const done = n < step
        const current = n === step
        return (
          <li key={label} className="flex flex-1 items-center gap-2" aria-current={current ? 'step' : undefined}>
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors ${
                done ? 'bg-primary text-white' : current ? 'border-2 border-primary bg-white text-primary' : 'border border-line bg-white text-slate-400'
              }`}
            >
              {done ? <Check className="h-4 w-4" aria-hidden="true" /> : n}
            </span>
            <span className={`hidden text-xs font-semibold sm:block ${current ? 'text-navy' : 'text-slate-500'}`}>{label}</span>
            {n < STEPS.length && <span className={`h-px flex-1 ${done ? 'bg-primary' : 'bg-line'}`} aria-hidden="true" />}
          </li>
        )
      })}
    </ol>
  )
}

function Alert({ children, tone = 'error' }) {
  const cls = tone === 'error' ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900'
  return (
    <p className={`flex items-start gap-2 rounded-xl p-3 text-sm ${cls}`} role="alert">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export default function Login() {
  usePageMeta('Customer Login', 'Log in to see your Sensora sensors, renewals and service requests.')
  const navigate = useNavigate()
  const { loggedIn } = usePortalSession()

  const [step, setStep] = useState(1)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // step 1
  const [details, setDetails] = useState({ name: '', mobile: '', email: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [notFound, setNotFound] = useState(false)
  // step 2
  const [requestKey, setRequestKey] = useState('')
  const [sent, setSent] = useState(null) // { masked, expiresAt, sentAt }

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(EXPIRED_FLAG)) {
        window.sessionStorage.removeItem(EXPIRED_FLAG)
        setNotice('Your session expired, please log in again.')
      }
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    if (loggedIn) navigate('/my-sensors', { replace: true })
  }, [loggedIn, navigate])

  // ------------------------------------------------------------ step 1
  const inFlight = useRef(false) // blocks a fast double click before `busy` re-renders
  const submitDetails = async (e) => {
    e.preventDefault()
    if (busy || inFlight.current) return
    const next = {}
    if (details.name.trim().split(/\s+/).length < 2) next.name = 'Enter your full name (first and last name).'
    if (!/^[6-9]\d{9}$/.test(details.mobile)) next.mobile = 'Enter your 10-digit mobile number.'
    if (!EMAIL_RE.test(details.email.trim())) next.email = 'Enter a valid email address.'
    setFieldErrors(next)
    if (Object.keys(next).length) {
      document.getElementById(Object.keys(next)[0])?.focus()
      return
    }
    inFlight.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const r = await requestCode(details.name.trim(), details.email.trim(), `+91${details.mobile}`)
      if (r.status === 'MATCHED') {
        await deliver(r.requestKey)
      } else {
        setNotFound(true)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  // ------------------------------------------------------------ email the code (first send + resend)
  const deliver = async (key) => {
    const r = await sendCode(key)
    if (r.status === 'SENT') {
      setRequestKey(r.requestKey)
      setSent({ masked: r.masked, expiresAt: Date.now() + (r.expiresInMinutes || 5) * 60000, sentAt: Date.now() })
      setStep(2)
      return
    }
    setRequestKey(key)
    if (r.status === 'INVALID') restart(r.message || 'This login request has expired. Please start again.')
    else setError(r.message || 'We could not send the code. Please try again.')
  }

  const resend = async () => {
    if (busy || inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      await deliver(requestKey)
    } catch (err) {
      setError(err.message)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  const restart = (msg) => {
    setStep(1)
    setRequestKey('')
    setSent(null)
    setNotice(msg)
  }

  if (notFound) {
    const q = new URLSearchParams({ name: details.name.trim(), phone: details.mobile, email: details.email.trim() })
    return (
      <Shell>
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky text-primary">
            <SearchX className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl font-bold">We couldn&apos;t find a purchase with these details.</h2>
          <p className="mt-2">Are you new to Sensora? Tell us what you need and our team will get in touch.</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to={`/get-a-quote?${q}`} className="btn-primary">Enquiry Now</Link>
            <button type="button" className="btn-outline" onClick={() => setNotFound(false)}>Try different details</button>
          </div>
          <p className="mt-4 text-xs text-slate-500">Bought from us already? Use the name, mobile number and email you gave us at purchase.</p>
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      <Progress step={step} />
      {notice && <div className="mb-5"><Alert tone="warn">{notice}</Alert></div>}

      {step === 1 && (
        <form onSubmit={submitDetails} noValidate className="space-y-5">
          <h2 className="text-xl font-bold">Verify your details</h2>
          <p className="-mt-3 text-sm">Use the details you gave us when you bought your sensors.</p>
          <Input id="name" label="Full name" autoComplete="name" value={details.name} error={fieldErrors.name}
            onChange={(v) => setDetails((d) => ({ ...d, name: v }))} />
          <div>
            <label htmlFor="mobile" className="mb-1.5 block text-sm font-medium text-navy">Mobile number</label>
            <div className="flex">
              <span className="flex items-center rounded-l-lg border border-r-0 border-line bg-mist px-3 text-sm font-medium text-navy" aria-hidden="true">+91</span>
              <input id="mobile" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={details.mobile}
                onChange={(e) => setDetails((d) => ({ ...d, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                className="input rounded-l-none" aria-invalid={Boolean(fieldErrors.mobile)} aria-describedby={fieldErrors.mobile ? 'mobile-error' : undefined}
                aria-label="Mobile number, 10 digits after +91" />
            </div>
            {fieldErrors.mobile && <p id="mobile-error" className="mt-1 text-xs font-medium text-red-600" role="alert">{fieldErrors.mobile}</p>}
          </div>
          <Input id="email" label="Email" type="email" autoComplete="email" value={details.email} error={fieldErrors.email}
            onChange={(v) => setDetails((d) => ({ ...d, email: v }))} />
          {error && <Alert>{error}</Alert>}
          <button type="submit" className="btn-primary w-full py-3.5" disabled={busy} aria-busy={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {busy ? 'Checking…' : 'Continue'}
          </button>
        </form>
      )}

      {step === 2 && sent && (
        <CodeStep
          key={sent.sentAt}
          sent={sent}
          requestKey={requestKey}
          busy={busy}
          error={error}
          onResend={resend}
          onStartAgain={() => { setError(''); restart('') }}
          onVerified={(token) => { setSession(token); navigate('/my-sensors', { replace: true }) }}
        />
      )}
    </Shell>
  )
}

function CodeStep({ sent, requestKey, busy, error, onResend, onStartAgain, onVerified }) {
  const [digits, setDigits] = useState(Array(CODE_LEN).fill(''))
  const [now, setNow] = useState(Date.now())
  const [wrong, setWrong] = useState(0)
  const [shake, setShake] = useState(false)
  const [checking, setChecking] = useState(false)
  const [msg, setMsg] = useState('')
  const refs = useRef([])

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    refs.current[0]?.focus()
    return () => clearInterval(id)
  }, [])

  const left = Math.max(0, Math.round((sent.expiresAt - now) / 1000))
  const resendIn = Math.max(0, RESEND_AFTER - Math.round((now - sent.sentAt) / 1000))
  const locked = wrong >= MAX_ATTEMPTS
  const expired = left === 0

  const submit = async (code) => {
    if (checking || locked || expired) return
    setChecking(true)
    setMsg('')
    try {
      const r = await verifyCode(requestKey, code)
      if (r.status === 'VERIFIED' && r.token) {
        onVerified(r.token)
        return
      }
      const n = wrong + 1
      setWrong(n)
      setShake(true)
      setTimeout(() => setShake(false), 500)
      setDigits(Array(CODE_LEN).fill(''))
      refs.current[0]?.focus()
      setMsg(n >= MAX_ATTEMPTS ? '' : `That code didn't work. ${MAX_ATTEMPTS - n} ${MAX_ATTEMPTS - n === 1 ? 'attempt' : 'attempts'} left.`)
    } catch (err) {
      setMsg(err.message)
    } finally {
      setChecking(false)
    }
  }

  const setAt = (i, val) => {
    const next = [...digits]
    next[i] = val
    setDigits(next)
    if (next.every(Boolean)) submit(next.join(''))
  }

  const onChange = (i, e) => {
    const v = e.target.value.replace(/\D/g, '')
    if (!v) return setAt(i, '')
    if (v.length > 1) return fill(i, v)
    setAt(i, v)
    if (i < CODE_LEN - 1) refs.current[i + 1]?.focus()
  }

  const fill = (start, text) => {
    const v = text.replace(/\D/g, '').slice(0, CODE_LEN - start)
    if (!v) return
    const next = [...digits]
    for (let k = 0; k < v.length; k++) next[start + k] = v[k]
    setDigits(next)
    refs.current[Math.min(start + v.length, CODE_LEN - 1)]?.focus()
    if (next.every(Boolean)) submit(next.join(''))
  }

  const onKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus()
    if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus()
    if (e.key === 'ArrowRight' && i < CODE_LEN - 1) refs.current[i + 1]?.focus()
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">Enter your 6-digit code</h2>
        <p className="mt-1 text-sm">
          We&apos;ve emailed a 6-digit code to <span className="font-semibold text-navy">{sent.masked}</span>.
        </p>
      </div>

      <fieldset disabled={locked || expired || checking}>
        <legend className="sr-only">6-digit login code</legend>
        <div className={`flex justify-between gap-2 ${shake ? 'motion-safe:animate-[shake_0.4s]' : ''}`}>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => (refs.current[i] = el)}
              value={d}
              onChange={(e) => onChange(i, e)}
              onKeyDown={(e) => onKeyDown(i, e)}
              onPaste={(e) => { e.preventDefault(); fill(i, e.clipboardData.getData('text')) }}
              onFocus={(e) => e.target.select()}
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              pattern="[0-9]*"
              maxLength={CODE_LEN}
              aria-label={`Digit ${i + 1} of ${CODE_LEN}`}
              className={`h-14 w-full min-w-0 rounded-xl border text-center font-display text-2xl font-bold text-navy outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-mist ${msg && !checking ? 'border-red-300' : 'border-line'}`}
            />
          ))}
        </div>
      </fieldset>

      <div className="flex items-center justify-between text-sm">
        <span role="timer" aria-live="off" className={left <= 60 ? 'font-semibold text-red-600' : 'text-body'}>
          {expired ? 'Code expired' : `Code expires in ${fmt(left)}`}
        </span>
        {checking && <span className="flex items-center gap-1.5"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Checking…</span>}
      </div>

      {locked && (
        <p className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Too many wrong codes — request a new code.
        </p>
      )}
      {expired && !locked && <Alert tone="warn">Code expired — request a new one.</Alert>}
      {msg && <Alert>{msg}</Alert>}
      {error && <Alert>{error}</Alert>}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
        <button type="button" className="font-medium text-primary disabled:text-slate-400" onClick={onResend} disabled={busy || resendIn > 0}>
          {busy ? 'Sending…' : resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
        </button>
        <button type="button" className="font-medium text-primary" onClick={onStartAgain}>Not your email? Start again</button>
      </div>
    </div>
  )
}


function Input({ id, label, error, onChange, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-navy">{label}</label>
      <input id={id} {...props} onChange={(e) => onChange(e.target.value)} className="input"
        aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
      {error && <p id={`${id}-error`} className="mt-1 text-xs font-medium text-red-600" role="alert">{error}</p>}
    </div>
  )
}

function Shell({ children }) {
  return (
    <section className="relative isolate min-h-[70vh] overflow-hidden py-10 sm:py-16">
      <HeroBackground slides={HERO_SLIDES} wash="none" indicators={false} />
      <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-white/55 via-white/35 to-white/70" aria-hidden="true" />
      <div className="container-x relative z-10 max-w-xl">
        <div className="mb-6 text-center">
          <p className="eyebrow justify-center"><span className="h-px w-6 bg-primary" aria-hidden="true" /> Customer Login</p>
          <h1 className="h-display mt-3 text-3xl sm:text-4xl">Your sensors, in one place</h1>
          <p className="mt-2 text-sm">No password needed — we&apos;ll send you a one-time code.</p>
        </div>
        <div className="card p-5 sm:p-8">{children}</div>
      </div>
    </section>
  )
}
