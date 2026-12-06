import { dismissToastByKey, pushToast, type ToastInput } from '../../components/ui/toast/toastStore'
import type { DashboardCamera, IncidentType } from '../../features/dashboard/api/types'
import { formatTime } from '../../lib/format'
import { acquireRealtimeConnection, subscribeToEvents, type RealtimeEvent } from '../../lib/realtime/realtime'

// Turns the API's SignalR events into notifications. Payloads mirror AlertDto, IncidentDto and the hub
// payload records (PetroVision.API/Hubs), in camelCase with enums as names.

interface AlertPayload {
  id: number
  type: 'PPE' | 'Fall' | 'Fire' | 'Smoke'
  level: 'Low' | 'Medium' | 'High'
  cameraId: number
  cameraName: string
  location: string
}

interface IncidentPayload {
  id: number
  type: IncidentType
  status: 'Active' | 'Acknowledged' | 'Closed'
  cameraName: string
  location: string
  handlerId: number | null
  handler: string | null
  changedById?: number
  change?: 'IncidentAcknowledged' | 'IncidentReassigned' | 'IncidentClosed'
}

interface CameraStatusPayload {
  cameraId: number
  health: 'Online' | 'Offline'
}

interface CamerasChangedPayload {
  action: 'created' | 'updated' | 'deleted'
  cameraId: number
  camera: (DashboardCamera & { mutedUntil: string | null; muteReason: string | null }) | null
}

type CameraChange = Pick<DashboardCamera, 'name' | 'location' | 'isMuted' | 'mutedUntil' | 'muteReason'>
const pick = ({ name, location, isMuted, mutedUntil, muteReason }: CameraChange): CameraChange =>
  ({ name, location, isMuted, mutedUntil, muteReason })

export interface ToastContext {
  /** The signed-in user: no toast for what they did themselves. */
  userId: number
  /** Cameras as currently shown (names, and the mute state before this change). */
  cameras: DashboardCamera[] | undefined
}

/** What to show and what to remove for one event. */
export interface ToastDecision {
  show?: ToastInput
  /** Keys of toasts this event makes out of date (e.g. a new incident someone else acknowledged). */
  dismiss?: string[]
}

const where = (cameraName: string, location: string) => (location ? `${cameraName} · ${location}` : cameraName)
const incidentTitle = (type: IncidentPayload['type']) => (type === 'Other' ? 'Incident reported' : `${type} detected`)
const incidentKey = (id: number) => `incident:${id}`
const sameInstant = (a: string | null, b: string | null) => (a && b ? Date.parse(a) === Date.parse(b) : a === b)

export function toToast(event: RealtimeEvent, payload: unknown, ctx: ToastContext): ToastDecision {
  switch (event) {
    case 'AlertCreated': {
      const alert = payload as AlertPayload
      return {
        show: {
          // A burst from one camera becomes one toast with a counter.
          key: alert.type === 'Smoke' ? `smoke-alert:${alert.id}` : `alert:${alert.cameraId}:${alert.type}`,
          tone: alert.level === 'High' ? 'danger' : alert.level === 'Medium' ? 'warning' : 'info',
          title: alert.type === 'PPE' ? 'PPE missing' : alert.type === 'Smoke' ? 'Smoke detected' : `${alert.type} alert`,
          message: where(alert.cameraName, alert.location),
          href: `/alerts/${alert.id}`,
          durationMs: alert.level === 'High' ? 15_000 : 8_000,
        },
      }
    }

    case 'AlertUpdated': {
      const alert = payload as AlertPayload & { status: 'New' | 'Acknowledged' | 'Dismissed' }
      return alert.type === 'Smoke' && alert.status !== 'New' ? { dismiss: [`smoke-alert:${alert.id}`] } : {}
    }

    case 'IncidentCreated': {
      const incident = payload as IncidentPayload
      return {
        show: {
          key: incidentKey(incident.id),
          tone: 'danger',
          title: incidentTitle(incident.type),
          message: where(incident.cameraName, incident.location),
          href: `/incidents/${incident.id}`,
          durationMs: null, // an incident does not disappear on its own
        },
      }
    }

    case 'IncidentUpdated': {
      const incident = payload as IncidentPayload
      if (incident.status === 'Active') return {}
      const dismiss = [incidentKey(incident.id)]
      if (incident.changedById === ctx.userId) return { dismiss }
      const who = incident.handler ?? 'A colleague'
      const what = `the ${incident.type === 'Other' ? 'incident' : incident.type.toLowerCase()} at ${incident.cameraName}`
      return {
        dismiss,
        show:
          incident.status === 'Acknowledged'
            ? { key: `incident-update:${incident.id}`, tone: 'info', title: incident.change === 'IncidentReassigned' ? 'Incident reassigned' : 'Incident acknowledged', message: `${who} is handling ${what}.`, href: `/incidents/${incident.id}` }
            : { key: `incident-update:${incident.id}`, tone: 'success', title: 'Incident closed', message: `Incident #${incident.id} · ${incident.cameraName}`, href: `/incidents/${incident.id}` },
      }
    }

    case 'CameraStatusChanged': {
      const status = payload as CameraStatusPayload
      const name = ctx.cameras?.find(c => c.id === status.cameraId)?.name ?? `Camera ${status.cameraId}`
      const key = `camera:${status.cameraId}`
      return status.health === 'Offline'
        ? {
            dismiss: [key],
            show: { key, tone: 'warning', title: 'Camera offline', message: `${name} stopped reporting. Nothing is watched there until it is back.`, href: `/live-monitoring/${status.cameraId}`, durationMs: 10_000 },
          }
        : { dismiss: [key], show: { key, tone: 'success', title: 'Camera back online', message: `${name} is reporting again.`, durationMs: 6_000 } }
    }

    case 'CamerasChanged': {
      const change = payload as CamerasChangedPayload
      const before = ctx.cameras?.find(c => c.id === change.cameraId)
      const key = `mute:${change.cameraId}`

      if (change.action === 'created' && change.camera) {
        return { show: { tone: 'info', title: 'Camera added', message: where(change.camera.name, change.camera.location) } }
      }
      if (change.action === 'deleted') {
        return { show: { tone: 'info', title: 'Camera removed', message: before ? where(before.name, before.location) : undefined } }
      }
      if (!change.camera || !before) return {}

      const pause = change.camera
      const pauseMessage = () =>
        `${pause.name}${pause.mutedUntil ? ` until ${formatTime(pause.mutedUntil)}` : ''}${pause.muteReason ? ` · ${pause.muteReason}` : ''}. Fire, smoke and falls still alert.`
      if (pause.isMuted && !before.isMuted) {
        return { dismiss: [key], show: { key, tone: 'warning', title: 'PPE alerts paused', message: pauseMessage() } }
      }
      // Muting a camera that is already muted sets a new end time (or reason): everyone must see the new one.
      if (pause.isMuted && before.isMuted && (!sameInstant(pause.mutedUntil, before.mutedUntil) || pause.muteReason !== before.muteReason)) {
        return { dismiss: [key], show: { key, tone: 'warning', title: 'PPE pause changed', message: pauseMessage() } }
      }
      if (!change.camera.isMuted && before.isMuted) {
        return { dismiss: [key], show: { key, tone: 'success', title: 'PPE alerts resumed', message: change.camera.name, durationMs: 6_000 } }
      }
      return {} // other edits (name, models...) are visible on the page; no need to interrupt
    }

    default:
      return {}
  }
}

/**
 * Listens to the live connection and shows notifications until the returned function is called.
 * While the tab is in the background the title counts what arrived: "(2) Petro Vision 360".
 */
export function startRealtimeToasts(ctx: () => ToastContext): () => void {
  const release = acquireRealtimeConnection()
  const baseTitle = document.title
  let unseen = 0

  // The cameras in ctx come from the last dashboard load, which runs a moment after each event.
  // Changes seen here since then win, so two quick changes to one camera are compared correctly.
  const latest = new Map<number, CameraChange>()
  const current = (): ToastContext => {
    const base = ctx()
    return latest.size === 0 ? base : { ...base, cameras: base.cameras?.map(c => ({ ...c, ...latest.get(c.id) })) }
  }

  const stop = subscribeToEvents((event, payload) => {
    const decision = toToast(event, payload, current())
    if (event === 'CamerasChanged') {
      const { cameraId, camera } = payload as CamerasChangedPayload
      if (camera) latest.set(cameraId, pick(camera))
      else latest.delete(cameraId)
    }
    for (const key of decision.dismiss ?? []) dismissToastByKey(key)
    if (!decision.show) return
    pushToast(decision.show)
    if (document.visibilityState === 'hidden') document.title = `(${++unseen}) ${baseTitle}`
  })

  const onVisible = () => {
    if (document.visibilityState === 'visible' && unseen > 0) {
      unseen = 0
      document.title = baseTitle
    }
  }
  document.addEventListener('visibilitychange', onVisible)

  return () => {
    stop()
    release()
    document.removeEventListener('visibilitychange', onVisible)
    document.title = baseTitle
  }
}
