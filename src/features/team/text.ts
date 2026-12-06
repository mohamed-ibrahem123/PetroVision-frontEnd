import { formatTime } from '../../lib/format'
import type { ActivityEntry, Agent } from './api/types'

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]!.toUpperCase())
    .join('')

export const lastActiveText = (agent: Agent) =>
  agent.status === 'Expired' ? '—' : agent.isOnline ? 'now' : agent.lastActiveAt ? formatTime(agent.lastActiveAt) : 'Never signed in'

// AuditAction (PetroVision.DAL/Enums/AuditAction.cs) as the past-tense verb of an activity line.
const VERBS: Record<string, string> = {
  AlertAcknowledged: 'Acknowledged',
  AlertDismissed: 'Dismissed',
  AlertEscalated: 'Escalated',
  IncidentCreated: 'Opened',
  IncidentAcknowledged: 'Acknowledged',
  IncidentClosed: 'Closed',
  IncidentReassigned: 'Reassigned',
  CameraCreated: 'Added',
  CameraUpdated: 'Edited',
  CameraModelsUpdated: 'Changed models of',
  CameraMuted: 'Paused PPE alerts on',
  CameraUnmuted: 'Resumed PPE alerts on',
  CameraDeleted: 'Removed',
  CameraRequestSubmitted: 'Requested',
  AnnouncementPosted: 'Posted',
  AnnouncementDeleted: 'Deleted',
  HandoverCreated: 'Wrote',
  ProfileUpdated: 'Updated',
  PasswordChanged: 'Changed password',
  PasswordReset: 'Reset password',
}

/** "Closed Incident #1041 · False alarm". */
export function activityText(entry: ActivityEntry) {
  const verb = VERBS[entry.action]
  const base = verb === 'Changed password' || verb === 'Reset password' ? verb : `${verb ?? entry.action} ${entry.item}`
  return entry.details ? `${base} · ${entry.details}` : base
}
