import { describe, expect, it } from 'vitest'
import type { LoginResponse } from '../../features/auth/api/types'
import { clearSession, getSession, saveSession } from './session'

const response = (expiresAt: string): LoginResponse => ({
  token: 'jwt',
  expiresAt,
  user: { id: 1, fullName: 'Mona', employeeCode: '4821', email: 'm@p.com', role: 'Agent', departmentId: 1, departmentName: 'Unit 1', mustChangePassword: false, permissions: [] },
})

describe('session', () => {
  it('uses sessionStorage unless the user asks to stay signed in', () => {
    saveSession(response('2999-01-01T00:00:00Z'), false)
    expect(sessionStorage.length).toBe(1)
    expect(localStorage.length).toBe(0)

    saveSession(response('2999-01-01T00:00:00Z'), true)
    expect(sessionStorage.length).toBe(0)
    expect(localStorage.length).toBe(1)
    expect(getSession()?.user.fullName).toBe('Mona')
  })

  it('drops an expired or corrupted session', () => {
    saveSession(response('2000-01-01T00:00:00Z'), true)
    expect(getSession()).toBeNull()
    expect(localStorage.length).toBe(0)

    sessionStorage.setItem('petrovision.session', '{not json')
    expect(getSession()).toBeNull()
  })

  it('clears both stores on sign-out', () => {
    saveSession(response('2999-01-01T00:00:00Z'), true)
    clearSession()
    expect(getSession()).toBeNull()
  })
})
