import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { UserIcon } from '../../../components/ui/icons'
import { TextField } from '../../../components/ui/TextField'
import { ApiError } from '../../../lib/api/client'
import { authApi } from '../api/authApi'
import { AuthLayout } from '../components/AuthLayout'
import { savePendingReset } from '../passwordResetStore'
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '../schemas/passwordResetSchemas'
import { LIMITS } from '../schemas/rules'
import styles from './AuthForm.module.css'

export interface ResetPasswordLocationState {
  /** The API's reply to forgot-password (the same whether the account exists or not). */
  message: string
}

export function ForgotPasswordPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [banner, setBanner] = useState<string>()
  // sign-in passes what the user had already typed
  const typed = (location.state as { identifier?: unknown } | null)?.identifier

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onTouched',
    defaultValues: { identifier: typeof typed === 'string' ? typed : '' },
  })

  const onValid = async ({ identifier }: ForgotPasswordFormValues) => {
    setBanner(undefined)
    const trimmed = identifier.trim()
    try {
      const { message } = await authApi.forgotPassword({ identifier: trimmed })
      savePendingReset(trimmed)
      navigate('/reset-password', { state: { message } satisfies ResetPasswordLocationState })
    } catch (error) {
      const fieldError = error instanceof ApiError ? Object.values(error.fieldErrors)[0]?.[0] : undefined
      if (fieldError) setError('identifier', { type: 'server', message: fieldError }, { shouldFocus: true })
      else setBanner(error instanceof ApiError ? error.message : 'Something went wrong. Try again.')
    }
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your employee ID or email. We will send a 6-digit code to the email on your account."
    >
      <form className={styles.form} onSubmit={event => void handleSubmit(onValid)(event)} noValidate aria-label="Request a reset code">
        {banner && <Alert>{banner}</Alert>}

        <TextField
          id="identifier"
          label="Employee ID or email"
          icon={<UserIcon />}
          placeholder="e.g. EMP-1001 or name@company.com"
          autoComplete="username"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={LIMITS.identifierMax}
          required
          error={errors.identifier?.message}
          {...register('identifier')}
        />

        <Button type="submit" block loading={isSubmitting} loadingText="Sending code…">
          Send code
        </Button>

        <p className={styles.footer}>
          Remembered it? <Link to="/sign-in">Back to sign in</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
