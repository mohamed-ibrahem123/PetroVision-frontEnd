import { authorizedRequest } from '../../../lib/api/authorized'
import type { ActivityEntry, Agent, AssignableRole, AgentDetail, AgentStatus, CameraRequest, Permission, RequestStatus, SignupRequest } from './types'

// AgentsController, SignupRequestsController, CameraRequestsController and ActivityController.
// The API scopes managers to their own department.
export const teamApi = {
  signups: (signal?: AbortSignal) => authorizedRequest<SignupRequest[]>('/api/SignupRequests', { signal }),
  signup: (userId: number, signal?: AbortSignal) => authorizedRequest<SignupRequest>(`/api/SignupRequests/${userId}`, { signal }),
  approveSignup: (userId: number, body: { permissions: Permission[]; role?: AssignableRole; departmentId?: number }) =>
    authorizedRequest<SignupRequest>(`/api/SignupRequests/${userId}/approve`, { method: 'POST', body }),
  routeSignup: (userId: number, departmentId: number) =>
    authorizedRequest<SignupRequest>(`/api/SignupRequests/${userId}/route`, { method: 'POST', body: { departmentId } }),
  rejectSignup: (userId: number, reason: string) =>
    authorizedRequest<SignupRequest>(`/api/SignupRequests/${userId}/reject`, { method: 'POST', body: { reason } }),

  agents: (status: AgentStatus, signal?: AbortSignal) => authorizedRequest<Agent[]>(`/api/Agents?status=${status}`, { signal }),
  agent: (id: number, signal?: AbortSignal) => authorizedRequest<AgentDetail>(`/api/Agents/${id}`, { signal }),
  setPermissions: (id: number, permissions: Permission[]) =>
    authorizedRequest<Agent>(`/api/Agents/${id}/permissions`, { method: 'PUT', body: { permissions } }),
  /** Every changed row of the permissions table in one save: all or nothing. */
  setTeamPermissions: (agents: { agentId: number; permissions: Permission[] }[]) =>
    authorizedRequest<Agent[]>('/api/Agents/permissions', { method: 'PUT', body: { agents } }),
  endService: (id: number) => authorizedRequest<Agent>(`/api/Agents/${id}/end-service`, { method: 'POST' }),
  reactivate: (id: number) => authorizedRequest<Agent>(`/api/Agents/${id}/reactivate`, { method: 'POST' }),
  activity: (userId: number, take: number, signal?: AbortSignal) =>
    authorizedRequest<ActivityEntry[]>(`/api/Activity/team?userId=${userId}&take=${take}`, { signal }),

  cameraRequests: (status: RequestStatus, signal?: AbortSignal) =>
    authorizedRequest<CameraRequest[]>(`/api/CameraRequests?status=${status}`, { signal }),
  cameraRequest: (id: number, signal?: AbortSignal) => authorizedRequest<CameraRequest>(`/api/CameraRequests/${id}`, { signal }),
  approveCameraRequest: (id: number) => authorizedRequest<CameraRequest>(`/api/CameraRequests/${id}/approve`, { method: 'POST' }),
  rejectCameraRequest: (id: number, reason: string) =>
    authorizedRequest<CameraRequest>(`/api/CameraRequests/${id}/reject`, { method: 'POST', body: { reason } }),
}
