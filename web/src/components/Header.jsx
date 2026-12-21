import { CTA_LABEL } from '../config/site.js'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { ChevronDown, LogOut, Menu, Cpu, X } from 'lucide-react'
import { logout, usePortalSession } from '../lib/portal.js'
import Logo from './Logo.jsx'

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/products', label: 'Products' },
  { to: '/service-request', label: 'Service Request' },
  { to: '/become-a-dealer', label: 'Become a Dealer' },
  { to: '/contact', label: 'Contact' },
]

const linkClass = ({ isActive }) =>
  `relative px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'text-primary after:absolute after:inset-x-3 after:-bottom-[17px] after:h-0.5 after:rounded-full after:bg-primary'
      : 'text-body hover:text-navy'
  }`

export default function Header() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { loggedIn, profile } = usePortalSession()
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-lg">
        <div className="container-x flex h-16 items-center justify-between">
          <Link to="/" aria-label="Sensora Technologies home">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={linkClass}>
                {n.label}
              </NavLink>
            ))}
            <Link to="/get-a-quote" className="btn-primary ml-4 py-2.5">
              {CTA_LABEL}
            </Link>
            {loggedIn ? <AccountMenu profile={profile} /> : (
              <Link to="/login" className="btn-outline ml-2 py-2.5">Customer Login</Link>
            )}
          </nav>

          <button
            type="button"
            className="rounded-lg p-2 text-navy md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {open && (
          <nav id="mobile-nav" className="border-t border-line bg-white md:hidden" aria-label="Mobile">
            <div className="container-x flex flex-col py-3">
              {NAV.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-sky text-primary' : 'text-body'}`
                  }
                >
                  {n.label}
                </NavLink>
              ))}
              <Link to="/get-a-quote" className="btn-primary mt-3">
                {CTA_LABEL}
              </Link>
              {loggedIn ? (
                <>
                  <Link to="/my-sensors" className="btn-outline mt-2">My Sensors</Link>
                  <button type="button" className="mt-2 rounded-lg px-3 py-2.5 text-sm font-medium text-body" onClick={() => logout().then(() => navigate('/login'))}>Logout</button>
                </>
              ) : (
                <Link to="/login" className="btn-outline mt-2">Customer Login</Link>
              )}
            </div>
          </nav>
        )}
      </header>
    </>
  )
}

function AccountMenu({ profile }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const initials = `${profile?.firstName?.[0] ?? ''}${profile?.lastName?.[0] ?? ''}`.toUpperCase() || 'Me'
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])
  return (
    <div ref={ref} className="relative ml-2 flex items-center gap-1">
      <Link to="/my-sensors" className="btn-outline py-2.5">My Sensors</Link>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Account menu"
        className="flex items-center gap-1 rounded-full p-0.5 pr-1.5 hover:bg-mist">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{initials}</span>
        <ChevronDown className="h-4 w-4 text-body" aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-2 w-48 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-[var(--shadow-lift)]">
          <Link role="menuitem" to="/my-sensors" className="flex items-center gap-2 px-4 py-2.5 text-sm text-navy hover:bg-mist">
            <Cpu className="h-4 w-4 text-primary" aria-hidden="true" /> My Sensors
          </Link>
          <button role="menuitem" type="button" onClick={() => logout().then(() => navigate('/login'))}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-navy hover:bg-mist">
            <LogOut className="h-4 w-4 text-primary" aria-hidden="true" /> Logout
          </button>
        </div>
      )}
    </div>
  )
}
