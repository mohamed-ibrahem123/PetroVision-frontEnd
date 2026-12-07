import { HubConnectionBuilder, HubConnectionState, LogLevel, type HubConnection } from '@microsoft/signalr'
import { getSession } from '../auth/session'

// One SignalR connection to /hubs/events for the whole app (server -> client only).
// The server puts Managers/Agents in their department's group and the Owner in "owners".

/** Event names sent by the API (PetroVision.API/Hubs/EventNames.cs). */
export const REALTIME_EVENTS = [
  'AlertCreated',
  'AlertUpdated',
  'IncidentCreated',
  'IncidentUpdated',
  'CameraStatusChanged',
  'CamerasChanged',
  /** A sign-up or camera request was sent or decided: { kind: 'signup' | 'camera' }. */
  'TeamRequestsChanged',
  'NotesChanged',
] as const
export type RealtimeEvent = (typeof REALTIME_EVENTS)[number]

export type RealtimeStatus = 'connecting' | 'live' | 'reconnecting' | 'offline'

type EventListener = (event: RealtimeEvent, payload: unknown) => void
type StatusListener = (status: RealtimeStatus) => void

const RETRY_AFTER_FAILURE_MS = 15_000

let connection: HubConnection | null = null
let status: RealtimeStatus = 'offline'
let retryTimer: ReturnType<typeof setTimeout> | undefined
let users = 0
const eventListeners = new Set<EventListener>()
const statusListeners = new Set<StatusListener>()

function setStatus(next: RealtimeStatus) {
  status = next
  for (const listener of statusListeners) listener(next)
}

function build(): HubConnection {
  const hub = new HubConnectionBuilder()
    .withUrl('/hubs/events', { accessTokenFactory: () => getSession()?.token ?? '' })
    // 0, 2, 5, 10, 20, 30 s, then every 30 s: a control room screen must come back on its own.
    .withAutomaticReconnect({ nextRetryDelayInMilliseconds: ctx => [0, 2000, 5000, 10000, 20000][ctx.previousRetryCount] ?? 30000 })
    .configureLogging(LogLevel.Warning)
    .build()

  for (const name of REALTIME_EVENTS) {
    hub.on(name, (payload: unknown) => {
      for (const listener of eventListeners) listener(name, payload)
    })
  }
  hub.onreconnecting(() => setStatus('reconnecting'))
  hub.onreconnected(() => setStatus('live'))
  hub.onclose(() => {
    setStatus('offline')
    scheduleRetry()
  })
  return hub
}

function scheduleRetry() {
  clearTimeout(retryTimer)
  if (users > 0) retryTimer = setTimeout(() => void connect(), RETRY_AFTER_FAILURE_MS)
}

async function connect() {
  if (!getSession() || users === 0) return
  connection ??= build()
  if (connection.state !== HubConnectionState.Disconnected) return
  setStatus('connecting')
  try {
    await connection.start()
    setStatus('live')
  } catch {
    // API down or token rejected: pages keep polling; try again later.
    setStatus('offline')
    scheduleRetry()
  }
}

/** Starts the connection while at least one caller needs it. Returns the release function. */
export function acquireRealtimeConnection(): () => void {
  users++
  void connect()
  return () => {
    users = Math.max(0, users - 1)
    if (users === 0) {
      clearTimeout(retryTimer)
      const closing = connection
      connection = null
      void closing?.stop()
      setStatus('offline')
    }
  }
}

export function subscribeToEvents(listener: EventListener) {
  eventListeners.add(listener)
  return () => {
    eventListeners.delete(listener)
  }
}

export function subscribeToStatus(listener: StatusListener) {
  statusListeners.add(listener)
  return () => {
    statusListeners.delete(listener)
  }
}

export const getRealtimeStatus = () => status
