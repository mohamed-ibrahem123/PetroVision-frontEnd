import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../lib/api/client'
import { mapSignupError } from './signupErrors'

describe('mapSignupError', () => {
  it('puts duplicate email and employee ID on their fields', () => {
    expect(mapSignupError(new ApiError(409, 'conflict', 'This email is already registered.')).fields.email).toMatch(/already exists/)
    expect(mapSignupError(new ApiError(409, 'conflict', 'This employee code is already registered.')).fields.employeeCode).toMatch(/already registered/)
  })

  it('maps ASP.NET validation keys to form fields', () => {
    const error = new ApiError(400, 'validation', 'x', { Email: ['The Email field is not a valid e-mail address.'], '$.role': ['bad role'], Other: ['other'] })
    expect(mapSignupError(error)).toEqual({
      fields: { email: 'The Email field is not a valid e-mail address.', role: 'bad role' },
      banner: 'other',
    })
  })

  it('handles a department that was removed', () => {
    expect(mapSignupError(new ApiError(400, 'validation', 'Department not found.')).fields.departmentId).toMatch(/no longer available/)
  })

  it('falls back to a banner', () => {
    expect(mapSignupError(new ApiError(429, 'rateLimited', 'Too many attempts. Wait a minute, then try again.'))).toEqual({
      fields: {},
      banner: 'Too many attempts. Wait a minute, then try again.',
    })
    expect(mapSignupError(new Error('boom')).banner).toBeDefined()
  })
})
