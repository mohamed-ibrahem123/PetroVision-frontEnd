import { authorizedRequest } from '../../../lib/api/authorized'
import type { Dashboard, OwnerDashboard } from './types'

export const dashboardApi = {
  /** Manager / Agent: their department. */
  get: (signal?: AbortSignal) => authorizedRequest<Dashboard>('/api/Dashboard', { signal }),
  /** Owner: all departments. */
  getOwner: (signal?: AbortSignal) => authorizedRequest<OwnerDashboard>('/api/Dashboard/owner', { signal }),
  acknowledgeIncident: (id: number) => authorizedRequest<unknown>(`/api/Incidents/${id}/acknowledge`, { method: 'POST' }),
}
