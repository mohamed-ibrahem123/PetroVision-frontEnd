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
  resetCodeLength: 6,
  /** AuthService.ResetCodeResendDelay: a new code is not sent sooner than this. */
  resendDelaySeconds: 60,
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
      .min(1, 'Enter your full name.')
      .min(LIMITS.fullNameMin, `Name must be at least ${LIMITS.fullNameMin} characters.`)
      .max(LIMITS.fullNameMax, `Name must be ${LIMITS.fullNameMax} characters or fewer.`)
      .regex(FULL_NAME, 'Use letters, spaces, apostrophes, dots or hyphens only.'),
  )

export const email = z
  .string()
  .trim()
  .min(1, 'Enter your work email.')
  .max(LIMITS.emailMax, `Email must be ${LIMITS.emailMax} characters or fewer.`)
  .pipe(z.email('Enter a valid email, like name@company.com.'))

export const employeeCode = z
  .string()
  .trim()
  .min(1, 'Enter your employee ID.')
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
  .min(1, 'Create a password.')
  .refine(v => PASSWORD_RULES.every(rule => rule.test(v)), 'Password does not meet all the requirements below.')
  .refine(v => utf8Length(v) <= LIMITS.passwordMaxBytes, `Password is too long (${LIMITS.passwordMaxBytes} characters at most).`)
  .refine(v => v.trim() === v, 'Password cannot start or end with a space.')

/** Employee code or email, as the login and password-reset endpoints accept it. */
export const identifier = z
  .string()
  .trim()
  .min(1, 'Enter your employee ID or email.')
  .max(LIMITS.identifierMax, `This must be ${LIMITS.identifierMax} characters or fewer.`)

/** The 6-digit reset code; spaces from copy-pasting ("123 456") are ignored. */
export const resetCode = z
  .string()
  .transform(v => v.replace(/\s/g, ''))
  .pipe(
    z
      .string()
      .min(1, 'Enter the code from the email.')
      .regex(new RegExp(`^\\d{${LIMITS.resetCodeLength}}$`), `The code is ${LIMITS.resetCodeLength} digits.`),
  )

/**
 * Object-level check that a confirmation field matches its password.
 * It runs even while other fields still have errors (zod skips object checks by default once a field fails).
 */
export function confirmationMatches<K extends string, C extends string>(
  passwordKey: K,
  confirmKey: C,
): [(v: Record<K | C, string>) => boolean, z.core.$ZodCustomParams] {
  return [
    v => !v[confirmKey] || v[passwordKey] === v[confirmKey],
    {
      path: [confirmKey],
      message: 'Passwords do not match.',
      when: ({ value }: { value: unknown }) => {
        const v = value as Partial<Record<string, unknown>>
        return typeof v[passwordKey] === 'string' && typeof v[confirmKey] === 'string'
      },
    },
  ]
}
