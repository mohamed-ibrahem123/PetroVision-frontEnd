// Field rules shared by the auth forms. Limits match the backend DTOs and database columns,
// so anything the browser accepts, the API accepts too.

import * as z from 'zod'

export const LIMITS = {
  fullNameMin: 3,
  fullNameMax: 100,
  emailMax: 150,
  employeeCodeMax: 20,
  passwordMin: 8,
  /** BCrypt only hashes the first 72 bytes: anything after would be silently ignored. */
  passwordMaxBytes: 72,
  identifierMax: 150,
} as const

/** Letters in any script (Arabic included), spaces, apostrophes, dots and hyphens. */
const FULL_NAME = /^[\p{L}][\p{L}\p{M} .'-]*$/u
/** Same rule as the API: login treats anything containing "@" as an email. */
const EMPLOYEE_CODE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

export const collapseSpaces = (value: string) => value.trim().replace(/\s+/g, ' ')
const utf8Length = (value: string) => new TextEncoder().encode(value).length

export const fullName = z
  .string()
  .transform(collapseSpaces)
  .pipe(
    z
      .string()
      .min(1, { error: 'Enter your full name.', abort: true })
      .min(LIMITS.fullNameMin, `Name must be at least ${LIMITS.fullNameMin} characters.`)
      .max(LIMITS.fullNameMax, `Name must be ${LIMITS.fullNameMax} characters or fewer.`)
      .regex(FULL_NAME, 'Use letters, spaces, apostrophes, dots or hyphens only.'),
  )

export const email = z
  .string()
  .trim()
  .min(1, { error: 'Enter your work email.', abort: true })
  .max(LIMITS.emailMax, `Email must be ${LIMITS.emailMax} characters or fewer.`)
  .pipe(z.email('Enter a valid email, like name@company.com.'))

export const employeeCode = z
  .string()
  .trim()
  .min(1, { error: 'Enter your employee ID.', abort: true })
  .max(LIMITS.employeeCodeMax, `Employee ID must be ${LIMITS.employeeCodeMax} characters or fewer.`)
  .regex(EMPLOYEE_CODE, "Use letters, digits, '.', '_' or '-' only, starting with a letter or digit.")

/** Each rule is listed under the password field and ticked off as the user types. */
export const PASSWORD_RULES = [
  { id: 'length', label: `At least ${LIMITS.passwordMin} characters`, test: (v: string) => v.length >= LIMITS.passwordMin },
  { id: 'upper', label: 'One uppercase letter', test: (v: string) => /\p{Lu}/u.test(v) },
  { id: 'lower', label: 'One lowercase letter', test: (v: string) => /\p{Ll}/u.test(v) },
  { id: 'digit', label: 'One number', test: (v: string) => /\d/.test(v) },
] as const

export const newPassword = z
  .string()
  .min(1, { error: 'Create a password.', abort: true })
  .refine(v => PASSWORD_RULES.every(rule => rule.test(v)), 'Password does not meet all the requirements below.')
  .refine(v => utf8Length(v) <= LIMITS.passwordMaxBytes, `Password is too long (${LIMITS.passwordMaxBytes} characters at most).`)
  .refine(v => v.trim() === v, 'Password cannot start or end with a space.')
