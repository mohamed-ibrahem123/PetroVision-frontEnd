import { plural } from '../../lib/format'
import type { Dashboard, DashboardCamera, DetectionType, EventLevel } from './api/types'

// Wording and numbers derived from the dashboard data. Kept out of the components so they can be tested alone.

/** "2 Low · 1 Medium · 1 High", or "All clear". */
export function alertBreakdown({ low, medium, high }: Dashboard['activeAlertsByLevel']): string {
  const parts = [
    low > 0 && `${low} Low`,
    medium > 0 && `${medium} Medium`,
    high > 0 && `${high} High`,
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : 'All clear'
}

export const MODEL_LABEL: Record<DetectionType, string> = { PPE: 'PPE', Fall: 'Fall', Fire: 'Fire', Smoke: 'Smoke' }

export const modelList = (types: DetectionType[]) => types.map(t => MODEL_LABEL[t]).join(' · ')

/** Online share of cameras, 0-100 (no cameras = 0). */
export const availability = (online: number, total: number) => (total === 0 ? 0 : Math.round((online / total) * 100))

export const offlineCameras = (cameras: DashboardCamera[]) => cameras.filter(c => c.health === 'Offline')

/** Online cameras whose PPE alerts are paused (an offline camera is reported as offline instead). */
export const mutedCameras = (cameras: DashboardCamera[]) => cameras.filter(c => c.isMuted && c.health === 'Online')

/** One sentence for the "Safety activity" box. */
export function safetySummary(d: Dashboard): { text: string; tone: 'ok' | 'warning' | 'danger' } {
  if (d.camerasTotal === 0) return { text: 'No cameras are connected yet.', tone: 'warning' }

  const offline = d.camerasTotal - d.camerasOnline
  if (d.camerasOnline === 0) {
    return { text: `None of the ${plural(d.camerasTotal, 'camera')} is reporting. Nothing is being monitored right now.`, tone: 'danger' }
  }

  const monitoring = `Monitoring ${d.camerasOnline} of ${plural(d.camerasTotal, 'camera')}.`
  const muted = mutedCameras(d.cameras).length
  const problems = [
    d.activeIncident && 'An incident needs to be acknowledged.',
    offline > 0 && `${plural(offline, 'camera')} ${offline === 1 ? 'is' : 'are'} offline and should be checked.`,
    muted > 0 && `PPE alerts are paused on ${plural(muted, 'camera')}.`,
  ].filter(Boolean)

  if (problems.length) return { text: `${monitoring} ${problems.join(' ')}`, tone: d.activeIncident ? 'danger' : 'warning' }
  if (d.activeAlerts > 0) return { text: `${monitoring} All cameras are online; ${plural(d.activeAlerts, 'alert')} waiting for review.`, tone: 'ok' }
  return { text: 'All systems are healthy and all cameras are online.', tone: 'ok' }
}

export const LEVEL_LABEL: Record<EventLevel, string> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', INCIDENT: 'Incident' }
