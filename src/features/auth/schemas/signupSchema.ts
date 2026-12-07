import * as z from 'zod'
import type { SignupRequest } from '../api/types'
import { collapseSpaces, confirmationMatches, email, employeeCode, fullName, newPassword } from './rules'

export const signupSchema = z
  .object({
    fullName,
    email,
    password: newPassword,
    confirmPassword: z.string().min(1, 'Re-enter your password.'),
    employeeCode,
  })
  .refine(...confirmationMatches('password', 'confirmPassword'))

export type SignupFormValues = z.input<typeof signupSchema>
export type SignupField = keyof SignupFormValues

export const SIGNUP_STEPS = [
  { title: 'Account details', fields: ['fullName', 'email', 'employeeCode', 'password', 'confirmPassword'] },
  { title: 'Review & submit', fields: [] },
] as const satisfies ReadonlyArray<{ title: string; fields: readonly SignupField[] }>

export const emptySignupForm: SignupFormValues = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
  employeeCode: '',
}

/** Normalises validated form values into the API request. */
export function toSignupRequest(values: SignupFormValues): SignupRequest {
  return {
    fullName: collapseSpaces(values.fullName),
    email: values.email.trim().toLowerCase(),
    password: values.password,
    employeeCode: values.employeeCode.trim(),
  }
}

export const stepOfField = (field: SignupField) => SIGNUP_STEPS.findIndex(step => (step.fields as readonly string[]).includes(field))
