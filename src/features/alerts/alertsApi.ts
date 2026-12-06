import { authorizedRequest } from '../../lib/api/authorized'
import type { DetectionType } from '../dashboard/api/types'

export const alertTypes = ['PPE', 'Smoke', 'Fall', 'Fire'] as const satisfies readonly DetectionType[]
export const alertStatuses = ['New', 'Acknowledged', 'Dismissed'] as const
export const alertLevels = ['High', 'Medium', 'Low'] as const
export const dismissReasons = {
  OtherPerson: 'Other person',
  Reflection: 'Reflection',
  WrongDetection: 'Wrong detection',
} as const

export type DismissReason = keyof typeof dismissReasons
export type AlertStatus = typeof alertStatuses[number]
export type AlertLevel = typeof alertLevels[number]

export interface AlertRecord {
  id: number
  type: DetectionType
  status: AlertStatus
  level: AlertLevel
  reason: string
  confidence: number
  evidenceUrl: string | null
  cameraId: number
  cameraName: string
  location: string
  createdAt: string
  handledBy: string | null
  handledAt: string | null
  dismissReason: DismissReason | null
  incidentId: number | null
}

interface AlertPage {
  items: AlertRecord[]
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
}

export const alertTitle = (type: DetectionType) => type === 'PPE' ? 'PPE missing' : `${type} detected`

const root = '/api/Alerts'
export const alertsApi = {
  page: (query: URLSearchParams, signal: AbortSignal) => authorizedRequest<AlertPage>(`${root}/page?${query}`, { signal }),
  one: (id: number, signal: AbortSignal) => authorizedRequest<AlertRecord>(`${root}/${id}`, { signal }),
  acknowledge: (id: number) => authorizedRequest<AlertRecord>(`${root}/${id}/acknowledge`, { method: 'POST' }),
  dismiss: (id: number, reason: DismissReason) =>
    authorizedRequest<AlertRecord>(`${root}/${id}/dismiss`, { method: 'POST', body: { reason } }),
  escalate: (id: number) => authorizedRequest<{ id: number }>(`${root}/${id}/escalate`, { method: 'POST' }),
}
