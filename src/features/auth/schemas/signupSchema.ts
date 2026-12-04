import * as z from 'zod'
import type { SignupRequest } from '../api/types'
import { collapseSpaces, confirmationMatches, email, employeeCode, fullName, newPassword } from './rules'

export const signupSchema = z
  .object({
    // Step 1: personal information
    fullName,
    email,
    password: newPassword,
    confirmPassword: z.string().min(1, 'Re-enter your password.'),
    // Step 2: work details
    employeeCode,
    role: z.string().refine(v => v === 'Agent' || v === 'Manager', 'Select your role.'),
    departmentId: z.string().regex(/^[1-9]\d*$/, 'Select your department.'),
  })
  .refine(...confirmationMatches('password', 'confirmPassword'))

/** What the form holds: plain strings, so the role and department can start empty. */
export type SignupFormValues = z.input<typeof signupSchema>
export type SignupField = keyof SignupFormValues

export const SIGNUP_STEPS = [
  { title: 'Personal information', fields: ['fullName', 'email', 'password', 'confirmPassword'] },
  { title: 'Work details', fields: ['employeeCode', 'role', 'departmentId'] },
  { title: 'Review & submit', fields: [] },
] as const satisfies ReadonlyArray<{ title: string; fields: readonly SignupField[] }>

export const emptySignupForm: SignupFormValues = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
  employeeCode: '',
  role: '',
  departmentId: '',
}

/** Normalises validated form values into the API request. */
export function toSignupRequest(values: SignupFormValues): SignupRequest {
  return {
    fullName: collapseSpaces(values.fullName),
    email: values.email.trim().toLowerCase(),
    password: values.password,
    employeeCode: values.employeeCode.trim(),
    role: values.role === 'Manager' ? 'Manager' : 'Agent',
    departmentId: Number(values.departmentId),
  }
}

export const stepOfField = (field: SignupField) => SIGNUP_STEPS.findIndex(step => (step.fields as readonly string[]).includes(field))
