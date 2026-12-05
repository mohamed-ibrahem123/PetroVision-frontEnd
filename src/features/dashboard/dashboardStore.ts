import { useSyncExternalStore } from 'react'
import { ApiError } from '../../lib/api/client'
import { acquireRealtimeConnection, getRealtimeStatus, subscribeToEvents, subscribeToStatus } from '../../lib/realtime/realtime'
import { dashboardApi } from './api/dashboardApi'
import type { Dashboard } from './api/types'

// The department dashboard, shared by the app shell (sidebar badges, incident banner) and the dashboard page.
// Kept fresh by SignalR events; polling is the safety net when the live connection is down.

export interface DashboardState {
  status: 'idle' | 'loading' | 'ready' | 'error'
  data: Dashboard | null
  /** Set when the last load failed. With data, the screen shows the older data and says so. */
  error: string | null
  /** Epoch ms of the last successful load. */
  updatedAt: number | null
  refreshing: boolean
}

const INITIAL: DashboardState = { status: 'idle', data: null, error: null, updatedAt: null, refreshing: false }
const POLL_WHEN_LIVE_MS = 5 * 60_000
const POLL_WHEN_OFFLINE_MS = 30_000
const REFRESH_DEBOUNCE_MS = 400

let state = INITIAL
let inflight: AbortController | null = null
let debounce: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function update(patch: Partial<DashboardState>) {
  state = { ...state, ...patch }
  for (const listener of listeners) listener()
}

export async function loadDashboard() {
  inflight?.abort()
  const controller = new AbortController()
  inflight = controller
  update(state.data ? { refreshing: true } : { status: 'loading', refreshing: true })

  try {
    const data = await dashboardApi.get(controller.signal)
    if (controller.signal.aborted) return
    update({ status: 'ready', data, error: null, updatedAt: Date.now(), refreshing: false })
  } catch (error) {
    if (controller.signal.aborted) return
    const message = error instanceof ApiError ? error.message : 'Could not load the dashboard.'
    update({ status: state.data ? 'ready' : 'error', error: message, refreshing: false })
  } finally {
    if (inflight === controller) inflight = null
  }
}

/** Many events can arrive at once (e.g. a burst of detections): one reload covers them. */
export function scheduleDashboardRefresh(delay = REFRESH_DEBOUNCE_MS) {
  clearTimeout(debounce)
  debounce = setTimeout(() => void loadDashboard(), delay)
}

/** Loads the dashboard and keeps it current until the returned function is called. */
export function startDashboardUpdates(): () => void {
  void loadDashboard()

  const releaseConnection = acquireRealtimeConnection()
  const stopEvents = subscribeToEvents(() => scheduleDashboardRefresh())
  // Back online after a drop: events may have been missed.
  const stopStatus = subscribeToStatus(status => {
    if (status === 'live') scheduleDashboardRefresh(0)
  })

  const poll = setInterval(() => {
    const age = Date.now() - (state.updatedAt ?? 0)
    const limit = getRealtimeStatus() === 'live' ? POLL_WHEN_LIVE_MS : POLL_WHEN_OFFLINE_MS
    if (age >= limit && document.visibilityState === 'visible') void loadDashboard()
  }, 10_000)

  const onVisible = () => {
    if (document.visibilityState === 'visible' && Date.now() - (state.updatedAt ?? 0) > 30_000) void loadDashboard()
  }
  document.addEventListener('visibilitychange', onVisible)

  return () => {
    releaseConnection()
    stopEvents()
    stopStatus()
    clearInterval(poll)
    clearTimeout(debounce)
    document.removeEventListener('visibilitychange', onVisible)
    inflight?.abort()
    state = INITIAL // the next user must not see this department's data
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useDashboard = () => useSyncExternalStore(subscribe, () => state)

/** The current data, outside React (e.g. camera names for notifications). */
export const getDashboardSnapshot = () => state.data

export const useRealtimeStatus = () => useSyncExternalStore(subscribeToStatus, getRealtimeStatus)
