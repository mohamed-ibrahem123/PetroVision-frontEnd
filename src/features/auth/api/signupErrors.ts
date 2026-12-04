import { ApiError } from '../../../lib/api/client'
import type { SignupField } from '../schemas/signupSchema'

export interface SignupErrorResult {
  /** Errors to show under specific fields. */
  fields: Partial<Record<SignupField, string>>
  /** Error to show above the form when it does not belong to one field. */
  banner?: string
}

// ASP.NET reports validation errors by C# property name ("Email", "$.role" for JSON binding errors).
const SERVER_FIELD: Record<string, SignupField> = {
  fullname: 'fullName',
  email: 'email',
  password: 'password',
  employeecode: 'employeeCode',
  role: 'role',
  departmentid: 'departmentId',
}

const toField = (key: string) => SERVER_FIELD[key.replace(/^\$\./, '').toLowerCase()]

/** Turns a failed sign-up response into field errors the form can display. */
export function mapSignupError(error: unknown): SignupErrorResult {
  if (!(error instanceof ApiError)) return { fields: {}, banner: 'Something went wrong. Try again.' }

  const detail = error.message.toLowerCase()

  if (error.kind === 'conflict') {
    if (detail.includes('email')) return { fields: { email: 'An account with this email already exists. Sign in instead, or use another email.' } }
    if (detail.includes('employee code')) return { fields: { employeeCode: 'This employee ID is already registered. Check it, or contact your manager.' } }
  }

  if (error.kind === 'validation') {
    if (detail.includes('department not found')) return { fields: { departmentId: 'This department is no longer available. Choose another one.' } }
    if (detail.includes('owner')) return { fields: { role: 'Owner accounts cannot be requested here. Choose Safety Agent or Safety Manager.' } }

    const fields: SignupErrorResult['fields'] = {}
    const unmatched: string[] = []
    for (const [key, messages] of Object.entries(error.fieldErrors)) {
      const field = toField(key)
      if (field && messages[0]) fields[field] ??= messages[0]
      else if (messages[0]) unmatched.push(messages[0])
    }
    if (Object.keys(fields).length > 0 || unmatched.length > 0) {
      return { fields, banner: unmatched.length ? unmatched.join(' ') : undefined }
    }
  }

  return { fields: {}, banner: error.message }
}
