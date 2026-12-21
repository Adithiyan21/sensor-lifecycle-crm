// Customer login: calls the Apex REST endpoints through the site's own API path
// (Salesforce site: <basePath>/sf/api/services/apexrest/...; local dev: proxied by Vite, see vite.config.js).
// The session token lives in sessionStorage only (cleared when the tab closes) and is never logged.
import { useSyncExternalStore } from 'react'
import { BASE_PATH } from './base.js'

const API = `${BASE_PATH}/sf/api/services/apexrest/customer-portal`
const TOKEN_KEY = 'sensora-portal-token'
const PROFILE_KEY = 'sensora-portal-profile' // first/last name only, for the header avatar
export const EXPIRED_FLAG = 'sensora-portal-expired'

const listeners = new Set()
const emit = () => listeners.forEach((l) => l())

const read = (k) => {
  try {
    return window.sessionStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k, v) => {
  try {
    if (v == null) window.sessionStorage.removeItem(k)
    else window.sessionStorage.setItem(k, v)
  } catch {
    /* storage blocked: the user simply stays logged out */
  }
}

export const getToken = () => read(TOKEN_KEY)
export function setSession(token) {
  write(TOKEN_KEY, token)
  emit()
}
export function setProfile(customer) {
  write(PROFILE_KEY, customer ? JSON.stringify({ firstName: customer.firstName || '', lastName: customer.lastName || '' }) : null)
  emit()
}
export function clearSession({ expired = false } = {}) {
  write(TOKEN_KEY, null)
  write(PROFILE_KEY, null)
  if (expired) write(EXPIRED_FLAG, '1')
  emit()
}

let snap = { token: null, profileRaw: null, profile: null }
function snapshot() {
  const token = getToken()
  const profileRaw = read(PROFILE_KEY)
  if (token !== snap.token || profileRaw !== snap.profileRaw) {
    let profile = null
    try {
      profile = profileRaw ? JSON.parse(profileRaw) : null
    } catch {
      profile = null
    }
    snap = { token, profileRaw, profile }
  }
  return snap
}

/** { loggedIn, profile } — re-renders on login/logout. */
export function usePortalSession() {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    snapshot,
    snapshot,
  )
  return { loggedIn: Boolean(s.token), profile: s.profile }
}

export class SessionExpiredError extends Error {}

async function call(path, { method = 'POST', body, auth = false } = {}) {
  const headers = { Accept: 'application/json' }
  // The site's /sf/api proxy drops custom headers, so the portal token travels in the JSON body.
  if (auth) body = { ...(body || {}), token: getToken() || '' }
  if (body) headers['Content-Type'] = 'application/json'
  let res
  try {
    // credentials: 'omit' — the portal authenticates with X-Portal-Token only. Sending the browser's
    // Salesforce cookies (e.g. a stale Experience Builder / admin session on this domain) makes the
    // site proxy reject the call with 401 before it ever reaches Apex.
    res = await fetch(`${API}/${path}`, {
      method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', credentials: 'omit',
    })
  } catch {
    throw new Error('We could not reach the server. Check your connection and try again.')
  }
  if (res.status === 401) {
    // Only a call that carried a portal token can have an expired session.
    if (auth) throw new SessionExpiredError('Your session expired, please log in again.')
    throw new Error('We could not start your login. Please refresh the page and try again.')
  }
  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }
  if (!res.ok || !data) throw new Error(data?.message || 'Something went wrong. Please try again.')
  return data
}

export const requestCode = (name, email, phone) => call('code/request', { body: { name, email, phone } })
export const sendCode = (requestKey) => call('code/send', { body: { requestKey } })
export const verifyCode = (requestKey, code) => call('code/verify', { body: { requestKey, code } })
export const getDashboard = () => call('me', { auth: true })
export async function logout() {
  try {
    if (getToken()) await call('logout', { auth: true })
  } catch {
    /* clearing locally is what matters */
  } finally {
    clearSession()
  }
}
