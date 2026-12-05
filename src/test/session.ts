import type { LoginResponse, User } from '../features/auth/api/types'
import { saveSession } from '../lib/auth/session'

export const testUser = (overrides: Partial<User> = {}): User => ({
  id: 1,
  fullName: 'Adam Ali',
  employeeCode: '1001',
  email: 'manager@petrovision.com',
  role: 'Manager',
  departmentId: 1,
  departmentName: 'Unit 1',
  mustChangePassword: false,
  permissions: [],
  ...overrides,
})

/** Signs a test user in (sessionStorage), as the sign-in page would. */
export function signIn(overrides: Partial<User> = {}) {
  const response: LoginResponse = { token: 'test-token', expiresAt: '2999-01-01T00:00:00Z', user: testUser(overrides) }
  saveSession(response, false)
  return response.user
}
