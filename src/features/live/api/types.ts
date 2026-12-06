import type { CameraHealth, DashboardEvent, DetectionType } from '../../dashboard/api/types'

export type LiveFilter = 'All' | 'Warning' | 'Incident' | 'Offline'

/** LiveCameraDto: one tile of the grid. */
export interface LiveCamera {
  id: number
  name: string
  location: string
  health: CameraHealth
  lastSeenAt: string | null
  lastFps: number | null
  isMuted: boolean
  mutedUntil: string | null
  /** Enabled models only. */
  models: DetectionType[]
  /** Alerts nobody has handled yet. */
  openAlerts: number
  /** The latest incident that is not closed. */
  activeIncident: DashboardEvent | null
  hasLiveView: boolean
}

export interface LivePage {
  items: LiveCamera[]
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
  counts: { all: number; warning: number; incident: number; offline: number }
}

export interface LiveQuery {
  page: number
  pageSize: number
  filter: LiveFilter
  search: string
}

export interface CameraOverview {
  camera: LiveCamera
  latestEvents: DashboardEvent[]
}
