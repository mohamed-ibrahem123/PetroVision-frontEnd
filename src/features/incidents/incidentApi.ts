import { authorizedRequest } from '../../lib/api/authorized'
import type { IncidentStatus, IncidentType } from '../dashboard/api/types'

export const statuses: readonly IncidentStatus[] = ['Active', 'Acknowledged', 'Closed']
export const types: readonly IncidentType[] = ['Fall', 'Fire', 'Smoke', 'Other']

export interface Incident {
  id: number
  type: IncidentType
  status: IncidentStatus
  confidence: number
  evidenceUrl: string | null
  note: string | null
  reportNote: string | null
  sourceAlertId: number | null
  cameraId: number
  cameraName: string
  location: string
  department: string
  handlerId: number | null
  handler: string | null
  createdAt: string
  closedAt: string | null
}

interface IncidentPage {
  items: Incident[]
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
}

interface Assignee { id: number; fullName: string; role: string }

const root = '/api/Incidents'
export const incidentApi = {
  page: (query: URLSearchParams, signal: AbortSignal) => authorizedRequest<IncidentPage>(`${root}/page?${query}`, { signal }),
  one: (id: number, signal: AbortSignal) => authorizedRequest<Incident>(`${root}/${id}`, { signal }),
  assignees: (signal: AbortSignal) => authorizedRequest<Assignee[]>(`${root}/assignees`, { signal }),
  create: (cameraId: number, type: IncidentType, note: string | null) =>
    authorizedRequest<Incident>(root, { method: 'POST', body: { cameraId, type, note } }),
  acknowledge: (id: number) => authorizedRequest<Incident>(`${root}/${id}/acknowledge`, { method: 'POST' }),
  close: (id: number, note: string) => authorizedRequest<Incident>(`${root}/${id}/close`, { method: 'POST', body: { note } }),
  reassign: (id: number, assigneeId: number) =>
    authorizedRequest<Incident>(`${root}/${id}/reassign`, { method: 'POST', body: { assigneeId } }),
}
