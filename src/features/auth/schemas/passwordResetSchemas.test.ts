import { describe, expect, it } from 'vitest'
import { forgotPasswordSchema, resetPasswordSchema, type ResetPasswordFormValues } from './passwordResetSchemas'

const valid: ResetPasswordFormValues = { identifier: '4710', code: '123456', newPassword: 'N3wPassword', confirmPassword: 'N3wPassword' }

const firstErrors = (values: Partial<ResetPasswordFormValues>) => {
  const result = resetPasswordSchema.safeParse({ ...valid, ...values })
  const errors: Record<string, string> = {}
  if (!result.success) for (const issue of result.error.issues) errors[issue.path.join('.')] ??= issue.message
  return errors
}

describe('forgotPasswordSchema', () => {
  it('requires an identifier', () => {
    expect(forgotPasswordSchema.safeParse({ identifier: '  ' }).success).toBe(false)
    expect(forgotPasswordSchema.safeParse({ identifier: 'ahmed@petrovision.com' }).success).toBe(true)
  })
})

describe('resetPasswordSchema', () => {
  it('accepts a complete form', () => {
    expect(resetPasswordSchema.safeParse(valid).success).toBe(true)
  })

  it('accepts a pasted code with spaces and returns the digits only', () => {
    const result = resetPasswordSchema.safeParse({ ...valid, code: ' 123 456 ' })
    expect(result.success && result.data.code).toBe('123456')
  })

  it.each([
    ['', 'Enter the code from the email.'],
    ['12345', 'The code is 6 digits.'],
    ['12345a', 'The code is 6 digits.'],
    ['1234567', 'The code is 6 digits.'],
  ])('rejects the code %j', (code, message) => {
    expect(firstErrors({ code }).code).toBe(message)
  })

  it('applies the same password rules as sign-up', () => {
    expect(firstErrors({ newPassword: 'weakpass', confirmPassword: 'weakpass' }).newPassword).toMatch(/requirements/)
  })

  it('checks the confirmation even when the code is still missing', () => {
    expect(firstErrors({ code: '', confirmPassword: 'Different1' }).confirmPassword).toBe('Passwords do not match.')
  })
})
