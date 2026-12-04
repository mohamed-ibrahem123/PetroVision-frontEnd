import { ApiError } from '../../../lib/api/client'
import type { ResetPasswordField } from '../schemas/passwordResetSchemas'

export interface ResetErrorResult {
  fields: Partial<Record<ResetPasswordField, string>>
  banner?: string
}

const SERVER_FIELD: Record<string, ResetPasswordField> = {
  identifier: 'identifier',
  code: 'code',
  newpassword: 'newPassword',
}

export function mapResetError(error: unknown): ResetErrorResult {
  if (!(error instanceof ApiError)) return { fields: {}, banner: 'Something went wrong. Try again.' }

  // The API gives one answer for a wrong code, an expired code, too many attempts and an unknown account.
  if (error.kind === 'validation' && /invalid or expired code/i.test(error.message)) {
    return { fields: { code: 'This code is wrong or has expired. Check the latest email, or send a new code.' } }
  }

  if (error.kind === 'validation') {
    const fields: ResetErrorResult['fields'] = {}
    for (const [key, messages] of Object.entries(error.fieldErrors)) {
      const field = SERVER_FIELD[key.replace(/^\$\./, '').toLowerCase()]
      if (field && messages[0]) fields[field] ??= messages[0]
    }
    if (Object.keys(fields).length) return { fields }
  }

  return { fields: {}, banner: error.message }
}
