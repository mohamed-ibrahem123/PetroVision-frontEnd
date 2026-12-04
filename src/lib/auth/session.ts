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
