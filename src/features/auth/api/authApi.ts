import { apiRequest } from '../../../lib/api/client'
import type { Department, ForgotPasswordRequest, LoginRequest, LoginResponse, MessageResponse, ResetPasswordRequest, SignupRequest } from './types'

export const authApi = {
  /** Public: the sign-up form needs it before the user has an account. */
  getDepartments: (signal?: AbortSignal) => apiRequest<Department[]>('/api/Departments', { signal }),

  signup: (request: SignupRequest) => apiRequest<MessageResponse>('/api/Auth/signup', { method: 'POST', body: request }),

  login: (request: LoginRequest) => apiRequest<LoginResponse>('/api/Auth/login', { method: 'POST', body: request }),

  /** Always answers with the same message, whether the account exists or not. */
  forgotPassword: (request: ForgotPasswordRequest) =>
    apiRequest<MessageResponse>('/api/Auth/forgot-password', { method: 'POST', body: request }),

  resetPassword: (request: ResetPasswordRequest) =>
    apiRequest<MessageResponse>('/api/Auth/reset-password', { method: 'POST', body: request }),
}
