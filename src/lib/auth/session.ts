import type { LoginResponse, User } from '../../features/auth/api/types'

// The JWT lives in localStorage when the user ticks "Keep me signed in", otherwise in sessionStorage
// (gone when the browser closes, the safer default on shared control-room machines).
const KEY = 'petrovision.session'

export interface Session {
  token: string
  expiresAt: string
  user: User
}

const stores = (): Storage[] => [localStorage, sessionStorage]

export function saveSession(response: LoginResponse, remember: boolean) {
  clearSession()
  clearSessionEnded()
  const session: Session = { token: response.token, expiresAt: response.expiresAt, user: response.user }
  ;(remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(session))
}

/** The stored session, or null when there is none or it has expired. */
export function getSession(now = Date.now()): Session | null {
  for (const store of stores()) {
    try {
      const raw = store.getItem(KEY)
      if (!raw) continue
      const session = JSON.parse(raw) as Session
      if (typeof session.token !== 'string' || !(Date.parse(session.expiresAt) > now)) {
        store.removeItem(KEY)
        continue
      }
      return session
    } catch {
      store.removeItem(KEY)
    }
  }
  return null
}

export function clearSession() {
  for (const store of stores()) store.removeItem(KEY)
}

export function updateSessionProfile(user: User) {
  const session = getSession()
  if (session?.user.id !== user.id) return

  const store = localStorage.getItem(KEY) ? localStorage : sessionStorage
  store.setItem(KEY, JSON.stringify({ ...session, user }))
}

export function renewSession(response: LoginResponse) {
  saveSession(response, localStorage.getItem(KEY) !== null)
}

// ---- session expiry ----
// The API answers 401 when the token expired or the account was changed (security stamp). Whoever is on screen
// (the app shell) listens and sends the user to sign in.

type Listener = () => void
const expiryListeners = new Set<Listener>()

export function onSessionExpired(listener: Listener) {
  expiryListeners.add(listener)
  return () => {
    expiryListeners.delete(listener)
  }
}

// Whichever redirect reaches the sign-in page first (this one or the route guard's), it can tell the user why.
const ENDED_KEY = 'petrovision.session-ended'

export function expireSession() {
  clearSession()
  try {
    sessionStorage.setItem(ENDED_KEY, '1')
  } catch {
    // storage blocked: the user just sees the sign-in page
  }
  for (const listener of expiryListeners) listener()
}

export const wasSessionEnded = () => {
  try {
    return sessionStorage.getItem(ENDED_KEY) === '1'
  } catch {
    return false
  }
}

export function clearSessionEnded() {
  try {
    sessionStorage.removeItem(ENDED_KEY)
  } catch {
    // ignore
  }
}
