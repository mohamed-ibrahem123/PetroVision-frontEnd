import type { LoginResponse, User } from '../auth/api/types'
import { authorizedRequest } from '../../lib/api/authorized'

const ME = '/api/Auth/me'
const PHOTO = ME + '/photo'

export const profileApi = {
  get: (signal: AbortSignal) => authorizedRequest<User>(ME, { signal }),
  update: (body: { fullName: string; email: string; currentPassword?: string }) =>
    authorizedRequest<User>(ME, { method: 'PUT', body }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    authorizedRequest<LoginResponse>('/api/Auth/change-password', { method: 'POST', body }),
  photo: (signal: AbortSignal) => authorizedRequest<Blob>(PHOTO, { signal, responseType: 'blob' }),
  uploadPhoto: (file: File) => {
    const body = new FormData()
    body.set('photo', file)
    return authorizedRequest<User>(PHOTO, { method: 'PUT', body })
  },
  removePhoto: () => authorizedRequest<User>(PHOTO, { method: 'DELETE' }),
}
