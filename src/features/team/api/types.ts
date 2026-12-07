import type { DetectionType } from '../../configuration/api/types'
import type { UserRole } from '../../auth/api/types'

// Mirrors PetroVision.BLL/DTOs/Team, CameraRequests and Activity. Enums travel as strings.

/** PetroVision.DAL/Enums/PermissionType.cs */
export type Permission = 'ManageCameras' | 'EditModelSettings' | 'ReassignIncidents' | 'ViewTeamLogs' | 'PostAnnouncements'

export type AgentStatus = 'Active' | 'Expired'

export interface Agent {
  id: number
  fullName: string
  employeeCode: string
  email: string
  status: AgentStatus
  isOnline: boolean
  lastActiveAt: string | null
  createdAt: string
  permissions: Permission[]
}

export interface AgentDetail extends Agent {
  department: string | null
  handledIncidents: number
}

export type AssignableRole = Exclude<UserRole, 'Owner'>

export interface SignupRequest {
  userId: number
  fullName: string
  employeeCode: string
  email: string
  role: AssignableRole | 'Unassigned'
  departmentId: number | null
  department: string | null
  appliedAt: string
  /** 2 = sent again after one rejection. */
  attempt: number
  maxAttempts: number
}

export type RequestStatus = 'Pending' | 'Approved' | 'Rejected'
export type CameraRequestType = 'Add' | 'Edit' | 'Remove'

export interface CameraValues {
  name: string
  location: string
  streamUrl: string
  models: DetectionType[]
}

export interface CameraRequest {
  id: number
  type: CameraRequestType
  status: RequestStatus
  cameraId: number | null
  /** The camera as it is now (edit / remove), while the request is pending. */
  before: CameraValues | null
  after: CameraValues
  reason: string | null
  requestedById: number
  requestedBy: string
  createdAt: string
  reviewedBy: string | null
  reviewedAt: string | null
  reviewNote: string | null
}

export interface ActivityEntry {
  id: number
  time: string
  userId: number | null
  user: string
  action: string
  entityType: string
  entityId: number | null
  item: string
  details: string | null
}
