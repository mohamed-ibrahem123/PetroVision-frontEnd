import * as z from 'zod'
import { confirmationMatches, identifier, newPassword, resetCode } from './rules'

export const forgotPasswordSchema = z.object({ identifier })
export type ForgotPasswordFormValues = z.input<typeof forgotPasswordSchema>

export const resetPasswordSchema = z
  .object({
    identifier,
    code: resetCode,
    newPassword,
    confirmPassword: z.string().min(1, 'Re-enter your new password.'),
  })
  .refine(...confirmationMatches('newPassword', 'confirmPassword'))

export type ResetPasswordFormValues = z.input<typeof resetPasswordSchema>
export type ResetPasswordField = keyof ResetPasswordFormValues
