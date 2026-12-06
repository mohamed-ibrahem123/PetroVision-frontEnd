import { authorizedRequest } from '../../../lib/api/authorized'
import { incidentApi } from '../../incidents/incidentApi'
import type { Dashboard, OwnerDashboard } from './types'

export const dashboardApi = {
  /** Manager / Agent: their department. */
  get: (signal?: AbortSignal) => authorizedRequest<Dashboard>('/api/Dashboard', { signal }),
  /** Owner: all departments. */
  getOwner: (signal?: AbortSignal) => authorizedRequest<OwnerDashboard>('/api/Dashboard/owner', { signal }),
  acknowledgeIncident: incidentApi.acknowledge,
}
