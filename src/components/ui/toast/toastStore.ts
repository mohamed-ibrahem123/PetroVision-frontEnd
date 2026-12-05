import { useSyncExternalStore } from 'react'

// App-wide notifications (top right). Plain module state, like the dashboard store, so non-React code
// (the realtime listener) can push toasts.

export type ToastTone = 'info' | 'success' | 'warning' | 'danger'

export interface ToastInput {
  /** Toasts with the same key merge into one with a counter ("PPE missing ×3") instead of stacking. */
  key?: string
  tone: ToastTone
  title: string
  message?: string
  href?: string
  actionLabel?: string
  /** How long it stays; null = until closed (incidents). */
  durationMs?: number | null
}

export interface Toast extends ToastInput {
  id: number
  count: number
  /** Epoch ms of the latest occurrence. */
  at: number
}

export const MAX_TOASTS = 4
const DEFAULT_DURATION_MS = 8000

let toasts: Toast[] = []
let nextId = 1
const timers = new Map<number, ReturnType<typeof setTimeout>>()
const held = new Set<number>()
const listeners = new Set<() => void>()

function emit(next: Toast[]) {
  toasts = next
  for (const listener of listeners) listener()
}

const pageHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden'

// A toast only counts down while someone can see it: one that arrives while the user is in another tab
// (Swagger, mail...) is still there when they come back, with its full time.
function schedule(toast: Toast) {
  clearTimeout(timers.get(toast.id))
  timers.delete(toast.id)
  if (held.has(toast.id) || pageHidden()) return
  const duration = toast.durationMs === undefined ? DEFAULT_DURATION_MS : toast.durationMs
  if (duration !== null) timers.set(toast.id, setTimeout(() => dismissToast(toast.id), duration))
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (pageHidden()) {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    } else {
      for (const toast of toasts) schedule(toast)
    }
  })
}

export function pushToast(input: ToastInput): number {
  const existing = input.key ? toasts.find(t => t.key === input.key) : undefined
  if (existing) {
    const merged: Toast = { ...existing, ...input, id: existing.id, count: existing.count + 1, at: Date.now() }
    emit([merged, ...toasts.filter(t => t.id !== existing.id)])
    schedule(merged)
    return merged.id
  }

  const toast: Toast = { ...input, id: nextId++, count: 1, at: Date.now() }
  let next = [toast, ...toasts]
  // Too many: drop the oldest that would go away anyway; toasts that wait to be closed stay.
  while (next.length > MAX_TOASTS) {
    const victim = [...next].reverse().find(t => t.durationMs !== null) ?? next[next.length - 1]!
    clearTimeout(timers.get(victim.id))
    timers.delete(victim.id)
    next = next.filter(t => t.id !== victim.id)
  }
  emit(next)
  schedule(toast)
  return toast.id
}

export function dismissToast(id: number) {
  clearTimeout(timers.get(id))
  timers.delete(id)
  held.delete(id)
  if (toasts.some(t => t.id === id)) emit(toasts.filter(t => t.id !== id))
}

export function dismissToastByKey(key: string) {
  const toast = toasts.find(t => t.key === key)
  if (toast) dismissToast(toast.id)
}

/** While the pointer or focus is on a toast it stays; it gets its full time again afterwards. */
export function holdToast(id: number) {
  clearTimeout(timers.get(id))
  timers.delete(id)
  held.add(id)
}

export function releaseToast(id: number) {
  held.delete(id)
  const toast = toasts.find(t => t.id === id)
  if (toast) schedule(toast)
}

export function clearToasts() {
  for (const timer of timers.values()) clearTimeout(timer)
  timers.clear()
  held.clear()
  emit([])
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useToasts = () => useSyncExternalStore(subscribe, () => toasts)
