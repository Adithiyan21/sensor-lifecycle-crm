import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import {
  Activity, AlertTriangle, Bike, CalendarClock, Car, CarFront, CheckCircle2, ClipboardList, Cpu, DoorOpen, Flame,
  FlaskConical, Gauge, LogOut, MapPin, Package, RefreshCw, Thermometer, UserRound, UtensilsCrossed, Waves, Wrench, XCircle,
} from 'lucide-react'
import { usePageMeta } from '../lib/usePageMeta.js'
import { useReducedMotion } from '../lib/media.js'
import { productPhoto } from '../lib/catalogue.js'
import { getImage } from '../lib/images.js'
import Photo from '../components/Photo.jsx'
import { SessionExpiredError, clearSession, getDashboard, logout, setProfile, usePortalSession } from '../lib/portal.js'

const DAY = 86400000
const FAMILY_ICONS = {
  Temperature: Thermometer, Pressure: Gauge, 'Gas Leak': Flame, 'Car Parking': Car, Door: DoorOpen, Motion: Activity,
  Level: Waves, 'Car Sensors': CarFront, 'Bike Sensors': Bike, 'Food Industry': UtensilsCrossed, Laboratory: FlaskConical,
}
const STATUS_STYLE = {
  Installed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Renewed: 'bg-sky text-primary border-brand-200',
  Purchased: 'bg-amber-50 text-amber-800 border-amber-200',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  Expired: 'bg-red-50 text-red-700 border-red-200',
}
const STATUS_TEXT = { Purchased: 'Pending installation' }
const FILTERS = ['All', 'Active', 'Expiring', 'Renewed', 'Pending', 'Cancelled']

// ------------------------------------------------------------------ helpers
const parseDate = (d) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00`) : null)
const endOfDay = (d) => (d ? new Date(d.getTime() + DAY - 1000) : null)
const fmtDate = (d) => {
  const x = typeof d === 'string' ? (d.length > 10 ? new Date(d) : parseDate(d)) : d
  return x ? x.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
}
const inr = (n) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`)
const isActive = (a) => a.status === 'Installed' || a.status === 'Renewed'
const daysLeft = (a) => (typeof a.daysToExpiry === 'number' ? a.daysToExpiry : null)
const isExpiring = (a) => isActive(a) && daysLeft(a) != null && daysLeft(a) >= 0 && daysLeft(a) <= 30
const matches = (a, f) =>
  f === 'All' ? true
    : f === 'Active' ? isActive(a)
    : f === 'Expiring' ? isExpiring(a)
    : f === 'Renewed' ? a.status === 'Renewed'
    : f === 'Pending' ? a.status === 'Purchased'
    : a.status === 'Cancelled'

function serviceLink(a, renewal) {
  const q = new URLSearchParams()
  if (renewal) q.set('type', 'renewal')
  if (a.productCode) q.set('product', a.productCode)
  if (a.serialNumber) q.set('serial', a.serialNumber)
  if (a.state) q.set('state', a.state)
  if (a.city) q.set('city', a.city)
  return `/service-request?${q}`
}

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

function CountUp({ value }) {
  const reduced = useReducedMotion()
  const [n, setN] = useState(reduced ? value : 0)
  useEffect(() => {
    if (reduced) return setN(value)
    let raf
    const t0 = performance.now()
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / 900)
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, reduced])
  return n
}

// ------------------------------------------------------------------ page
export default function MySensors() {
  usePageMeta('My Sensors', 'Your Sensora sensors, renewals and service requests.')
  const { loggedIn } = usePortalSession()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [tab, setTab] = useState('orders')

  useEffect(() => {
    if (!loggedIn) return undefined
    let alive = true
    getDashboard()
      .then((d) => {
        if (!alive) return
        setData(d)
        setProfile(d.customer)
      })
      .catch((err) => {
        if (!alive) return
        if (err instanceof SessionExpiredError) {
          clearSession({ expired: true })
          navigate('/login', { replace: true })
        } else setError(err.message)
      })
    return () => {
      alive = false
    }
  }, [loggedIn, navigate])

  const assets = useMemo(() => data?.assets ?? [], [data])
  const shown = useMemo(() => assets.filter((a) => matches(a, filter)), [assets, filter])
  const expiring = useMemo(() => assets.filter(isExpiring), [assets])

  if (!loggedIn) return <Navigate to="/login" replace />

  const doLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const c = data?.customer ?? {}
  const s = data?.summary ?? {}

  return (
    <div className="blueprint min-h-[70vh] pb-16">
      {/* Hero */}
      <section className="border-b border-line bg-white/80">
        <div className="container-x flex flex-col gap-5 py-8 sm:flex-row sm:items-end sm:justify-between sm:py-10">
          {data ? (
            <div>
              <p className="eyebrow"><span className="h-px w-6 bg-primary" aria-hidden="true" /> My Sensors</p>
              <h1 className="h-display mt-2 text-3xl sm:text-4xl">Welcome back, {c.firstName || 'there'} <span aria-hidden="true">👋</span></h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {c.accountName && <span className="font-semibold text-navy">{c.accountName}</span>}
                {c.city && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{c.city}</span>}
                {c.salesRep && <span className="inline-flex items-center gap-1"><UserRound className="h-3.5 w-3.5 text-primary" aria-hidden="true" />Your sales rep: {c.salesRep}</span>}
              </p>
            </div>
          ) : (
            <div className="w-full max-w-md space-y-3" aria-hidden="true">
              <Skel className="h-4 w-24" /><Skel className="h-9 w-72" /><Skel className="h-4 w-60" />
            </div>
          )}
          <button type="button" onClick={doLogout} className="btn-outline self-start py-2.5 sm:self-auto">
            <LogOut className="h-4 w-4" aria-hidden="true" /> Logout
          </button>
        </div>
      </section>

      <div className="container-x mt-8 space-y-8">
        {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-800" role="alert">{error}</p>}

        {expiring.length > 0 && (
          <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900 sm:flex-row sm:items-center sm:justify-between motion-safe:animate-[attention_2.4s_ease-in-out_infinite]" role="status">
            <p className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                <span className="font-semibold">Needs attention: </span>
                {expiring.length === 1 ? `${expiring[0].productName || expiring[0].name} expires` : `${expiring.length} sensors expire`} within 30 days.
              </span>
            </p>
            <Link to={serviceLink(expiring[0], true)} className="btn-primary shrink-0 py-2">Request renewal</Link>
          </div>
        )}

        {/* Summary tiles */}
        <section aria-label="Summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ['Active', s.active, CheckCircle2, 'text-emerald-600'],
            ['Expiring in 30 days', s.expiringIn30Days, CalendarClock, 'text-amber-600'],
            ['Renewed', s.renewed, RefreshCw, 'text-primary'],
            ['Pending installation', s.pendingInstallation, Package, 'text-amber-600'],
            ['Cancelled', s.cancelled, XCircle, 'text-slate-500'],
            ['Open service requests', s.openServiceRequests, Wrench, 'text-primary'],
          ].map(([label, v, Icon, color]) => (
            <div key={label} className="card p-4">
              {data ? (
                <>
                  <Icon className={`h-5 w-5 ${color}`} aria-hidden="true" />
                  <p className="mt-2 font-display text-3xl font-bold text-navy"><CountUp value={v ?? 0} /></p>
                  <p className="text-xs font-medium">{label}</p>
                </>
              ) : (
                <div className="space-y-2" aria-hidden="true"><Skel className="h-5 w-5" /><Skel className="h-8 w-12" /><Skel className="h-3 w-24" /></div>
              )}
            </div>
          ))}
        </section>

        {/* Sensors */}
        <section aria-labelledby="sensors-title">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 id="sensors-title" className="text-xl font-bold">Your sensors</h2>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter sensors">
              {FILTERS.map((f) => (
                <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    filter === f ? 'border-primary bg-primary text-white' : 'border-line bg-white text-navy hover:border-primary'
                  }`}>
                  {f} <span className={filter === f ? 'text-sky' : 'text-slate-400'}>{data ? assets.filter((a) => matches(a, f)).length : ''}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {!data && !error && [0, 1, 2].map((i) => <SkeletonCard key={i} />)}
            {data && shown.map((a, i) => <SensorCard key={`${a.serialNumber}-${i}`} a={a} />)}
          </div>
          {data && shown.length === 0 && (
            <Empty icon={Cpu} title={assets.length ? 'No sensors match this filter' : 'No sensors yet'}
              text={assets.length ? 'Try another filter to see the rest of your sensors.' : 'Sensors you buy from Sensora will appear here.'} />
          )}
        </section>

        {/* History tabs */}
        <section className="card overflow-hidden">
          <div className="grid grid-cols-3 border-b border-line sm:flex" role="tablist" aria-label="Account history">
            {[
              ['orders', 'Purchase history', data?.orders?.length],
              ['renewals', 'Renewals', data?.renewals?.length],
              ['cases', 'Service requests', data?.serviceRequests?.length],
            ].map(([id, label, n]) => (
              <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} onClick={() => setTab(id)}
                className={`min-w-0 border-b-2 px-2 py-3 text-xs font-semibold transition-colors sm:px-5 sm:py-3.5 sm:text-sm ${tab === id ? 'border-primary text-primary' : 'border-transparent text-body hover:text-navy'}`}>
                {label}{n != null && <span className="ml-1.5 hidden rounded-full sm:inline bg-mist px-2 py-0.5 text-xs">{n}</span>}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="p-4 sm:p-6">
            {!data ? <div className="space-y-3" aria-hidden="true"><Skel className="h-5 w-full" /><Skel className="h-5 w-full" /><Skel className="h-5 w-2/3" /></div>
              : tab === 'orders' ? <Orders rows={data.orders ?? []} />
              : tab === 'renewals' ? <Renewals rows={data.renewals ?? []} />
              : <Cases rows={data.serviceRequests ?? []} />}
          </div>
        </section>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ sensor card
function SensorCard({ a }) {
  const cancelled = a.status === 'Cancelled'
  const pending = a.status === 'Purchased'
  const install = parseDate(a.installDate)
  const end = endOfDay(parseDate(a.usageEndDate))
  const Icon = FAMILY_ICONS[a.productFamily] ?? Cpu
  const slot = a.productCode ? productPhoto(a.productCode) : null
  const hasPhoto = Boolean(slot && getImage(slot))
  const location = [a.city, a.state].filter(Boolean).join(', ')

  return (
    <article className={`card flex min-w-0 flex-col p-5 ${cancelled ? 'opacity-70 grayscale' : ''}`}>
      <div className="flex items-start gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-mist">
          {hasPhoto ? (
            <Photo slot={slot} alt="" className="h-full w-full" rounded="rounded-none" sizes="64px" />
          ) : (
            <Icon className="h-8 w-8 text-primary" strokeWidth={1.5} aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-bold leading-snug text-navy">{a.productName || a.name}</h3>
          <p className="text-xs">{[a.productCode, a.serialNumber && `S/N ${a.serialNumber}`].filter(Boolean).join(' · ')}</p>
          {location && <p className="mt-0.5 inline-flex items-center gap-1 text-xs"><MapPin className="h-3 w-3 text-primary" aria-hidden="true" />{location}</p>}
        </div>
        <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[a.status] ?? STATUS_STYLE.Cancelled}`}>
          {STATUS_TEXT[a.status] ?? a.status}
        </span>
      </div>

      <div className="mt-5">
        {cancelled ? (
          <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
            Cancelled on {fmtDate(a.closedDate)}{a.closedReason ? ` · ${a.closedReason}` : ''}
          </p>
        ) : pending ? (
          <p className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" /> Installation being scheduled
          </p>
        ) : end ? (
          <Countdown start={install} end={end} />
        ) : (
          <p className="rounded-xl bg-mist p-3 text-sm">Validity dates not available yet.</p>
        )}
      </div>

      <Timeline a={a} />

      {!cancelled && (
        <div className="mt-auto flex flex-wrap gap-2 pt-5">
          {!pending && <Link to={serviceLink(a, true)} className="btn-primary flex-1 py-2 text-sm">Request renewal</Link>}
          <Link to={serviceLink(a, false)} className="btn-outline flex-1 py-2 text-sm">Raise service request</Link>
        </div>
      )}
    </article>
  )
}

function Countdown({ start, end }) {
  const now = useNow(1000)
  const ms = end.getTime() - now
  const expired = ms <= 0
  const days = Math.floor(Math.max(ms, 0) / DAY)
  const hh = Math.floor((Math.max(ms, 0) % DAY) / 3600000)
  const mm = Math.floor((Math.max(ms, 0) % 3600000) / 60000)
  const ss = Math.floor((Math.max(ms, 0) % 60000) / 1000)
  const tone = expired ? 'grey' : days > 90 ? 'green' : days > 30 ? 'amber' : 'red'
  const stroke = { green: '#10b981', amber: '#f59e0b', red: '#ef4444', grey: '#94a3b8' }[tone]
  const total = start ? end.getTime() - start.getTime() : 365 * DAY
  const remainingPct = expired ? 0 : Math.min(1, Math.max(0, ms / Math.max(total, DAY)))
  const usedPct = start ? Math.min(100, Math.max(0, ((now - start.getTime()) / Math.max(total, DAY)) * 100)) : null
  const R = 34
  const C = 2 * Math.PI * R
  const pad = (n) => String(n).padStart(2, '0')

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-24 w-24 shrink-0">
        <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="40" cy="40" r={R} fill="none" stroke="#e2e8f0" strokeWidth="6" />
          <circle cx="40" cy="40" r={R} fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - remainingPct)} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {expired ? <span className="text-xs font-bold text-slate-500">Expired</span> : (
            <><span className="font-display text-2xl font-bold leading-none text-navy">{days}</span><span className="text-[10px] font-medium uppercase">days</span></>
          )}
        </div>
      </div>
      <div className="min-w-0 flex-1">
        {expired ? (
          <p className="text-sm font-semibold text-slate-600">Validity ended on {fmtDate(end)}</p>
        ) : (
          <p className="font-mono text-sm font-semibold tabular-nums" style={{ color: stroke }} role="timer" aria-label={`${days} days left`}>
            {days}d : {pad(hh)}h : {pad(mm)}m : {pad(ss)}s
          </p>
        )}
        <p className="text-xs">Valid until {fmtDate(end)}</p>
        {usedPct != null && (
          <div className="mt-2">
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Validity used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(usedPct)}>
              <div className="h-full rounded-full" style={{ width: `${usedPct}%`, background: stroke }} />
            </div>
            <p className="mt-1 flex justify-between text-[11px] text-slate-500"><span>{fmtDate(start)}</span><span>{fmtDate(end)}</span></p>
          </div>
        )}
      </div>
    </div>
  )
}

function Timeline({ a }) {
  const steps = [
    { label: 'Purchased', date: a.purchaseDate, done: true },
    { label: 'Installed', date: a.installDate, done: Boolean(a.installDate) },
  ]
  if (a.status === 'Renewed') steps.push({ label: 'Renewed', date: null, done: true })
  if (a.status === 'Cancelled') steps.push({ label: 'Cancelled', date: a.closedDate, done: true, bad: true })
  return (
    <ol className="mt-5 flex items-start" aria-label="Sensor timeline">
      {steps.map((st, i) => (
        <li key={st.label} className="relative flex flex-1 flex-col items-center text-center">
          {i > 0 && <span className={`absolute right-1/2 top-[5px] h-0.5 w-full ${st.done ? 'bg-primary/60' : 'bg-line'}`} aria-hidden="true" />}
          <span className={`relative z-10 h-3 w-3 rounded-full border-2 ${st.bad ? 'border-slate-400 bg-slate-400' : st.done ? 'border-primary bg-primary' : 'border-line bg-white'}`} aria-hidden="true" />
          <span className="mt-1.5 text-[11px] font-semibold text-navy">{st.label}</span>
          <span className="text-[10px] text-slate-500">{st.date ? fmtDate(st.date) : st.done ? '' : 'Pending'}</span>
        </li>
      ))}
    </ol>
  )
}

// ------------------------------------------------------------------ history
const chip = (text, tone) => {
  const t = {
    green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-800', red: 'bg-red-50 text-red-700',
    blue: 'bg-sky text-primary', grey: 'bg-slate-100 text-slate-600',
  }[tone]
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${t}`}>{text}</span>
}
const stageTone = (s = '') => (/won/i.test(s) ? 'green' : /lost/i.test(s) ? 'red' : 'blue')
const caseTone = (s = '') => (/closed|resolved/i.test(s) ? 'green' : /new/i.test(s) ? 'blue' : /escalat/i.test(s) ? 'red' : 'amber')

function Table({ head, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead><tr className="border-b border-line text-xs uppercase tracking-wide text-slate-500">{head.map((h) => <th key={h} scope="col" className="py-2 pr-4 font-semibold">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line/60 last:border-0">{r.map((cell, j) => <td key={j} className="py-3 pr-4 align-top">{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

function Orders({ rows }) {
  if (!rows.length) return <Empty icon={ClipboardList} title="No orders yet" text="Your purchases will appear here." />
  return <Table head={['Order', 'Date', 'Status', 'Amount']} rows={rows.map((o) => [
    <span key="n" className="font-semibold text-navy">{o.orderNumber}</span>, fmtDate(o.effectiveDate), chip(o.status, /activ/i.test(o.status) ? 'green' : 'blue'), inr(o.totalAmount)])} />
}

function Renewals({ rows }) {
  if (!rows.length) return <Empty icon={RefreshCw} title="No renewals yet" text="Renewal offers for your sensors will appear here." />
  return <Table head={['Renewal', 'Stage', 'Close date']} rows={rows.map((r) => [
    <span key="n" className="font-semibold text-navy">{r.name}</span>, chip(r.stage, stageTone(r.stage)), fmtDate(r.closeDate)])} />
}

function Cases({ rows }) {
  if (!rows.length) return <Empty icon={Wrench} title="No service requests" text="Need help with a sensor? Use “Raise service request” on its card." />
  return <Table head={['Request', 'Subject', 'Sensor', 'Status', 'Raised']} rows={rows.map((c) => [
    <span key="n" className="font-semibold text-navy">{c.caseNumber}</span>, c.subject || '—', c.assetName || '—', chip(c.status, caseTone(c.status)), fmtDate(c.createdDate)])} />
}

// ------------------------------------------------------------------ bits
function Empty({ icon: Icon, title, text }) {
  return (
    <div className="flex flex-col items-center py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky text-primary"><Icon className="h-6 w-6" aria-hidden="true" /></span>
      <p className="mt-3 font-semibold text-navy">{title}</p>
      <p className="mt-1 max-w-sm text-sm">{text}</p>
    </div>
  )
}

const Skel = ({ className = '' }) => <span className={`block motion-safe:animate-pulse rounded-md bg-slate-200/70 ${className}`} />

function SkeletonCard() {
  return (
    <div className="card space-y-4 p-5" aria-hidden="true">
      <div className="flex gap-4"><Skel className="h-16 w-16 rounded-xl" /><div className="flex-1 space-y-2"><Skel className="h-4 w-3/4" /><Skel className="h-3 w-1/2" /></div></div>
      <div className="flex items-center gap-4"><Skel className="h-24 w-24 rounded-full" /><div className="flex-1 space-y-2"><Skel className="h-4 w-full" /><Skel className="h-2 w-full" /></div></div>
      <Skel className="h-9 w-full" />
    </div>
  )
}
