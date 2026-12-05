import { authorizedRequest } from '../../../lib/api/authorized'
import type { Camera, CameraDetails, CameraModel, ConnectionTestResult, MuteChange, NewCamera } from './types'

// PetroVision.API/Controllers/CamerasController.cs. The API keeps every call to the user's own department.
export const camerasApi = {
  list: (signal?: AbortSignal) => authorizedRequest<Camera[]>('/api/Cameras', { signal }),
  get: (id: number, signal?: AbortSignal) => authorizedRequest<Camera>(`/api/Cameras/${id}`, { signal }),
  create: (camera: NewCamera) => authorizedRequest<Camera>('/api/Cameras', { method: 'POST', body: camera }),
  updateDetails: (id: number, details: CameraDetails) => authorizedRequest<Camera>(`/api/Cameras/${id}`, { method: 'PUT', body: details }),
  /** Replaces the camera's models: types left out are removed. */
  updateModels: (id: number, models: CameraModel[]) => authorizedRequest<Camera>(`/api/Cameras/${id}/models`, { method: 'PUT', body: models }),
  setMute: (id: number, change: MuteChange) => authorizedRequest<Camera>(`/api/Cameras/${id}/mute`, { method: 'PATCH', body: change }),
  remove: (id: number) => authorizedRequest<void>(`/api/Cameras/${id}`, { method: 'DELETE' }),
  testConnection: (streamUrl: string, signal?: AbortSignal) =>
    authorizedRequest<ConnectionTestResult>('/api/Cameras/test-connection', { method: 'POST', body: { streamUrl }, signal }),
}
