import { apiRequest } from '../../../lib/api/client'
import type { Department, LoginRequest, LoginResponse, MessageResponse, SignupRequest } from './types'

export const authApi = {
  /** Public: the sign-up form needs it before the user has an account. */
  getDepartments: (signal?: AbortSignal) => apiRequest<Department[]>('/api/Departments', { signal }),

  signup: (request: SignupRequest) => apiRequest<MessageResponse>('/api/Auth/signup', { method: 'POST', body: request }),

  login: (request: LoginRequest) => apiRequest<LoginResponse>('/api/Auth/login', { method: 'POST', body: request }),
}
