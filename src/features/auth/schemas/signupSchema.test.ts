import { describe, expect, it } from 'vitest'
import { emptySignupForm, signupSchema, toSignupRequest, type SignupFormValues } from './signupSchema'

const valid: SignupFormValues = {
  fullName: 'Mona Khaled',
  email: 'Mona.K@PetroVision.com ',
  password: 'Str0ngPass',
  confirmPassword: 'Str0ngPass',
  employeeCode: ' EMP-4821 ',
}

const errorsFor = (values: Partial<SignupFormValues>) => {
  const result = signupSchema.safeParse({ ...valid, ...values })
  if (result.success) return {}
  // the form shows the first error of each field
  const errors: Record<string, string> = {}
  for (const issue of result.error.issues) errors[issue.path.join('.')] ??= issue.message
  return errors
}

describe('signupSchema', () => {
  it('accepts a complete form', () => {
    expect(signupSchema.safeParse(valid).success).toBe(true)
  })

  it('reports every required field on an empty form', () => {
    const result = signupSchema.safeParse(emptySignupForm)
    expect(result.success).toBe(false)
    const paths = new Set(result.error?.issues.map(i => i.path[0]))
    expect([...paths].sort()).toEqual(['confirmPassword', 'email', 'employeeCode', 'fullName', 'password'].sort())
  })

  it.each([
    ['ab', /at least 3/],
    ['   ', /enter your full name/i],
    ['Mona 123', /letters/],
    ['x'.repeat(101), /100 characters/],
  ])('rejects the name %j', (fullName, message) => {
    expect(errorsFor({ fullName }).fullName).toMatch(message)
  })

  it('accepts Arabic and compound names', () => {
    expect(errorsFor({ fullName: 'محمد عادل' }).fullName).toBeUndefined()
    expect(errorsFor({ fullName: "Sara O'Neil-Smith" }).fullName).toBeUndefined()
  })

  it.each(['mona', 'mona@', 'mona@site', `${'a'.repeat(140)}@example.com`])('rejects the email %j', email => {
    expect(errorsFor({ email }).email).toBeDefined()
  })

  it.each([
    ['short1A', /requirements/],
    ['alllowercase1', /requirements/],
    ['ALLUPPERCASE1', /requirements/],
    ['NoDigitsHere', /requirements/],
    [' Str0ngPass', /space/],
    [`Aa1${'x'.repeat(70)}`, /too long/],
  ])('rejects the password %j', (password, message) => {
    expect(errorsFor({ password, confirmPassword: password }).password).toMatch(message)
  })

  it('checks the confirmation even while later steps are still empty', () => {
    const result = signupSchema.safeParse({ ...emptySignupForm, password: 'Str0ngPass', confirmPassword: 'other' })
    expect(result.error?.issues.find(i => i.path[0] === 'confirmPassword')?.message).toBe('Passwords do not match.')
  })

  it('requires the confirmation to match', () => {
    expect(errorsFor({ confirmPassword: 'Str0ngPas' }).confirmPassword).toBe('Passwords do not match.')
    expect(errorsFor({ confirmPassword: '' }).confirmPassword).toBe('Re-enter your password.')
  })

  it.each(['emp@1', 'EMP 1', '-12', 'x'.repeat(21)])('rejects the employee ID %j', employeeCode => {
    expect(errorsFor({ employeeCode }).employeeCode).toBeDefined()
  })

})

describe('toSignupRequest', () => {
  it('normalises the values the API stores', () => {
    expect(toSignupRequest({ ...valid, fullName: '  Mona   Khaled ' })).toEqual({
      fullName: 'Mona Khaled',
      email: 'mona.k@petrovision.com',
      password: 'Str0ngPass',
      employeeCode: 'EMP-4821',
    })
  })
})
