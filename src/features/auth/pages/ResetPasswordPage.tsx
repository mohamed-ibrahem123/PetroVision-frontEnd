import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { PasswordField } from '../../../components/ui/PasswordField'
import { TextField } from '../../../components/ui/TextField'
import { authApi } from '../api/authApi'
import { mapResetError } from '../api/resetErrors'
import { AuthLayout } from '../components/AuthLayout'
import { PasswordRequirements } from '../components/PasswordRequirements'
import { useSecondsUntil } from '../hooks/useSecondsUntil'
import { clearPendingReset, loadPendingReset, savePendingReset } from '../passwordResetStore'
import { resetPasswordSchema, type ResetPasswordField, type ResetPasswordFormValues } from '../schemas/passwordResetSchemas'
import { LIMITS } from '../schemas/rules'
import formStyles from './AuthForm.module.css'
import styles from './ResetPasswordPage.module.css'

export interface SignInNotice {
  notice: string
  identifier?: string
  /** success after a password reset, info when the session ended */
  tone?: 'success' | 'info'
}

const formatSeconds = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [pending, setPending] = useState(loadPendingReset)
  const [banner, setBanner] = useState<{ tone: 'danger' | 'info'; text: string } | undefined>(() => {
    const message = (location.state as { message?: unknown } | null)?.message
    return typeof message === 'string' ? { tone: 'info', text: message } : undefined
  })
  const [resending, setResending] = useState(false)
  const secondsLeft = useSecondsUntil((pending?.requestedAt ?? 0) + LIMITS.resendDelaySeconds * 1000)

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    getValues,
    trigger,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onTouched',
    defaultValues: { identifier: pending?.identifier ?? '', code: '', newPassword: '', confirmPassword: '' },
  })
  const newPassword = useWatch({ control, name: 'newPassword' })

  // Nothing was requested in this tab (direct visit, or the reset already finished): start over.
  if (!pending) return <Navigate to="/forgot-password" replace />

  const onValid = async (values: ResetPasswordFormValues) => {
    setBanner(undefined)
    try {
      const { message } = await authApi.resetPassword({
        identifier: pending.identifier,
        code: values.code.replace(/\s/g, ''),
        newPassword: values.newPassword,
      })
      clearPendingReset()
      navigate('/sign-in', { replace: true, state: { notice: message, identifier: pending.identifier } satisfies SignInNotice })
    } catch (error) {
      const { fields, banner } = mapResetError(error)
      const invalid = Object.keys(fields) as ResetPasswordField[]
      for (const field of invalid) setError(field, { type: 'server', message: fields[field] })
      const first = invalid.find(f => f !== 'identifier')
      if (first) requestAnimationFrame(() => setFocus(first, { shouldSelect: true }))
      if (banner) setBanner({ tone: 'danger', text: banner })
    }
  }

  const resend = async () => {
    setResending(true)
    setBanner(undefined)
    try {
      const { message } = await authApi.forgotPassword({ identifier: pending.identifier })
      savePendingReset(pending.identifier)
      setPending(loadPendingReset())
      setBanner({ tone: 'info', text: `${message} Only the newest code works.` })
    } catch (error) {
      setBanner({ tone: 'danger', text: mapResetError(error).banner ?? 'Could not send a new code. Try again.' })
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthLayout title="Create a new password" subtitle="Enter the code from the email, then choose a new password.">
      <form className={formStyles.form} onSubmit={event => void handleSubmit(onValid)(event)} noValidate aria-label="Reset password">
        {banner && <Alert tone={banner.tone}>{banner.text}</Alert>}

        <div className={styles.account}>
          <span>
            <span className={styles.accountLabel}>Account: </span>
            <span className={styles.accountValue}>{pending.identifier}</span>
          </span>
          <Link to="/forgot-password" state={{ identifier: pending.identifier }} className={formStyles.textLink}>
            Change
          </Link>
        </div>
        {errors.identifier && <Alert>{errors.identifier.message}</Alert>}

        <div className={formStyles.fields}>
          <TextField
            id="code"
            label="Verification code"
            placeholder="6-digit code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={LIMITS.resetCodeLength + 2}
            className={styles.code}
            required
            hint="Valid for 15 minutes. After 5 wrong tries you need a new code."
            error={errors.code?.message}
            {...register('code')}
          />
          <p className={styles.resend}>
            Didn't get it?{' '}
            <button type="button" className={styles.resendButton} onClick={() => void resend()} disabled={secondsLeft > 0 || resending}>
              {resending ? 'Sending…' : secondsLeft > 0 ? `Send a new code in ${formatSeconds(secondsLeft)}` : 'Send a new code'}
            </button>
          </p>

          <div className={formStyles.passwordGroup}>
            <PasswordField
              id="newPassword"
              label="New password"
              placeholder="Create a new password"
              autoComplete="new-password"
              required
              error={errors.newPassword?.message}
              describedById="new-password-requirements"
              {...register('newPassword', {
                onChange: () => {
                  if (getValues('confirmPassword')) void trigger('confirmPassword')
                },
              })}
            />
            <PasswordRequirements id="new-password-requirements" password={newPassword} />
          </div>
          <PasswordField
            id="confirmPassword"
            label="Confirm new password"
            placeholder="Re-enter the new password"
            autoComplete="new-password"
            required
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
        </div>

        <Button type="submit" block loading={isSubmitting} loadingText="Changing password…">
          Change password
        </Button>

        <p className={formStyles.footer}>
          <Link to="/sign-in">Back to sign in</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
