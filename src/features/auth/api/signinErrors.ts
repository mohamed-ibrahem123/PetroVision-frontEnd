import { ApiError } from '../../../lib/api/client'

export interface SigninErrorResult {
  message: string
  /** 'warning' when the credentials were right but the account cannot be used yet (pending, rejected, expired). */
  tone: 'danger' | 'warning'
  /** Clear the password so the user retypes it (wrong credentials). */
  resetPassword: boolean
}

export function mapSigninError(error: unknown): SigninErrorResult {
  if (!(error instanceof ApiError)) return { message: 'Something went wrong. Try again.', tone: 'danger', resetPassword: false }

  switch (error.kind) {
    case 'unauthorized':
      // Same message for an unknown user and a wrong password, so accounts cannot be discovered.
      return { message: 'Incorrect employee ID/email or password.', tone: 'danger', resetPassword: true }
    case 'forbidden':
      return { message: error.message, tone: 'warning', resetPassword: false }
    default:
      return { message: error.message, tone: 'danger', resetPassword: false }
  }
}
