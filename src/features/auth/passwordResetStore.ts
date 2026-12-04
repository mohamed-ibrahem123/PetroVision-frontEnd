// Remembers which account a reset code was requested for, and when, so the reset screen
// survives a refresh and the "send a new code" countdown stays right. Nothing secret is stored.
const KEY = 'petrovision.password-reset'

export interface PendingReset {
  identifier: string
  /** Epoch ms when the last code was requested. */
  requestedAt: number
}

export function savePendingReset(identifier: string, requestedAt = Date.now()) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ identifier, requestedAt } satisfies PendingReset))
  } catch {
    // storage blocked: the flow still works until the page is refreshed
  }
}

export function loadPendingReset(): PendingReset | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Partial<PendingReset> | null
    return value && typeof value.identifier === 'string' && typeof value.requestedAt === 'number'
      ? { identifier: value.identifier, requestedAt: value.requestedAt }
      : null
  } catch {
    return null
  }
}

export function clearPendingReset() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}
