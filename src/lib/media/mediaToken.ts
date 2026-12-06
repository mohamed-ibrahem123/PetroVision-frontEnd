import { useEffect, useState } from 'react'
import { authorizedRequest } from '../api/authorized'

// <img src> cannot send a header, so pictures and video carry ?access_token=. That token is a 10-minute
// "media" token (POST /api/Auth/media-token) that opens pictures and video only, never the session token:
// a URL that ends up in a proxy log or the browser history opens nothing else.

interface MediaToken {
  token: string
  expiresAt: string
}

const RENEW_BEFORE_MS = 2 * 60_000

let current: { token: string; expiresAt: number } | null = null
let pending: Promise<string> | null = null
const listeners = new Set<() => void>()

const isFresh = () => current !== null && current.expiresAt - Date.now() > RENEW_BEFORE_MS

/** A media token with at least two minutes left; callers at the same moment share one request. */
export function getMediaToken(): Promise<string> {
  if (isFresh()) return Promise.resolve(current!.token)
  pending ??= authorizedRequest<MediaToken>('/api/Auth/media-token', { method: 'POST' })
    .then(({ token, expiresAt }) => {
      current = { token, expiresAt: Date.parse(expiresAt) }
      for (const listener of listeners) listener()
      return token
    })
    .finally(() => {
      pending = null
    })
  return pending
}

/** Sign-out: the next user must not reuse it. */
export function clearMediaToken() {
  current = null
}

/** The current media token, renewed before it runs out; undefined until the first one arrives. */
export function useMediaToken(): string | undefined {
  const [token, setToken] = useState(() => (isFresh() ? current!.token : undefined))

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let alive = true
    const refresh = () => {
      getMediaToken()
        .then(next => {
          if (!alive) return
          setToken(next)
          clearTimeout(timer)
          timer = setTimeout(refresh, Math.max(5_000, (current?.expiresAt ?? 0) - Date.now() - RENEW_BEFORE_MS))
        })
        .catch(() => {
          if (alive) timer = setTimeout(refresh, 15_000)    // API down: pictures wait, try again
        })
    }
    const onRenewed = () => {
      if (current && alive) setToken(current.token)
    }
    listeners.add(onRenewed)
    refresh()
    return () => {
      alive = false
      clearTimeout(timer)
      listeners.delete(onRenewed)
    }
  }, [])

  return token
}

/** An API picture / video path with the media token, plus extra query values (e.g. a refresh counter). */
export function mediaUrl(path: string, token: string, extra: Record<string, string | number> = {}) {
  const query = new URLSearchParams({ access_token: token })
  for (const [k, v] of Object.entries(extra)) query.set(k, String(v))
  return `${path}?${query}`
}
