import * as z from 'zod'
import { LIMITS } from './rules'

// Sign-in checks presence and length only: password rules can change after an account was created,
// and telling an attacker which rule a guess breaks would only help them.
export const signinSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Enter your employee ID or email.')
    .max(LIMITS.identifierMax, `This must be ${LIMITS.identifierMax} characters or fewer.`),
  password: z.string().min(1, 'Enter your password.'),
  rememberMe: z.boolean(),
})

export type SigninFormValues = z.input<typeof signinSchema>
