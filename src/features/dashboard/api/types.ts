// Mirrors PetroVision.BLL/DTOs/Dashboard. Enums arrive as names (JsonStringEnumConverter).

export type DetectionType = 'PPE' | 'Fall' | 'Fire' | 'Smoke'
export type CameraHealth = 'Online' | 'Offline'
export type EventLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'INCIDENT'
/** Alert: New / Acknowledged / Dismissed. Incident: Active / Acknowledged / Closed. */
export type EventStatus = 'New' | 'Acknowledged' | 'Dismissed' | 'Active' | 'Closed'

export interface DashboardEvent {
  id: number
  kind: 'Alert' | 'Incident'
  title: string
  /** "Cam 2 · Zone A" */
  description: string
  level: EventLevel
  status: EventStatus
  cameraId: number
  time: string
}

export interface DashboardCamera {
  id: number
  name: string
  location: string
  health: CameraHealth
  /** PPE alerts paused until mutedUntil. Fire, smoke and falls are never paused. */
  isMuted: boolean
  mutedUntil: string | null
  muteReason: string | null
  lastSeenAt: string | null
  /** Enabled models only. */
  models: DetectionType[]
}

export interface Dashboard {
  departmentName: string
  setup: { camerasAdded: number; camerasWithModels: number; isComplete: boolean }
  needsSetup: boolean
  activeAlerts: number
  activeAlertsByLevel: { low: number; medium: number; high: number }
  openIncidents: number
  activeIncident: DashboardEvent | null
  camerasOnline: number
  camerasTotal: number
  modelsRunning: number
  modelTypes: DetectionType[]
  latestEvents: DashboardEvent[]
  cameras: DashboardCamera[]
  /** Managers only. */
  attention: { pendingSignups: number; pendingCameraRequests: number; cameraRequesters: string[] } | null
}

// ---- owner ----

export type IncidentType = 'Fall' | 'Fire' | 'Smoke' | 'Other'
export type IncidentStatus = 'Active' | 'Acknowledged' | 'Closed'

export interface OwnerDashboard {
  departments: number
  managersPending: number
  majorIncidents: number
  incidentsRequiringAttention: number
  devicesOnline: number
  devicesTotal: number
  pendingRequests: number
  managerRequests: { userId: number; applicant: string; department: string; status: string }[]
  recentIncidents: { id: number; type: IncidentType; camera: string; department: string; status: IncidentStatus; time: string }[]
}
