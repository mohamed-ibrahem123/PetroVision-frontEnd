import { authorizedRequest } from '../../lib/api/authorized'

export interface DailyEvents {
  date: string
  alerts: number
  incidents: number
}

export interface AnalyticsReport {
  from: string
  to: string
  days: number
  warnings: number
  previousWarnings: number
  warningsChangePercent: number | null
  incidents: number
  openIncidents: number
  falseAlarms: number
  falseAlarmRate: number
  avgAcknowledgeSeconds: number | null
  responseSampleCount: number
  eventsPerDay: DailyEvents[]
  categories: { type: string; count: number; percent: number }[]
  topCameras: { cameraId: number; camera: string; events: number; alerts: number; incidents: number }[]
}

export const getAnalytics = (days: number, department: number | undefined, signal: AbortSignal) => {
  const query = new URLSearchParams({ days: String(days) })
  if (department) query.set('departmentId', String(department))
  return authorizedRequest<AnalyticsReport>(`/api/Analytics?${query}`, { signal })
}

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
export const shortDate = (date: string) => day.format(new Date(date))
export const eventNumber = new Intl.NumberFormat('en-GB')
