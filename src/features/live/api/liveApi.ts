import { authorizedRequest } from '../../../lib/api/authorized'
import type { CameraOverview, LivePage, LiveQuery } from './types'

// PetroVision.API/Controllers/CamerasController.cs (live, overview, snapshot, live view).
export const liveApi = {
  page: ({ page, pageSize, filter, search }: LiveQuery, signal?: AbortSignal) => {
    const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize), filter })
    if (search.trim()) query.set('search', search.trim())
    return authorizedRequest<LivePage>(`/api/Cameras/live?${query}`, { signal })
  },
  overview: (id: number, signal?: AbortSignal) => authorizedRequest<CameraOverview>(`/api/Cameras/${id}/overview`, { signal }),
  acknowledgeIncident: (id: number) => authorizedRequest<unknown>(`/api/Incidents/${id}/acknowledge`, { method: 'POST' }),
  snapshotPath: (id: number) => `/api/Cameras/${id}/snapshot`,
  livePath: (id: number) => `/api/Cameras/${id}/live`,
}
