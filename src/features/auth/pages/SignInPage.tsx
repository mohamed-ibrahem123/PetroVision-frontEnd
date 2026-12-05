import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Checkbox } from '../../../components/ui/Checkbox'
import { UserIcon } from '../../../components/ui/icons'
import { PasswordField } from '../../../components/ui/PasswordField'
import { TextField } from '../../../components/ui/TextField'
import { clearSessionEnded, getSession, saveSession, wasSessionEnded } from '../../../lib/auth/session'
import { authApi } from '../api/authApi'
import { mapSigninError, type SigninErrorResult } from '../api/signinErrors'
import type { SignInNotice } from './ResetPasswordPage'
import { AuthLayout } from '../components/AuthLayout'
import { LIMITS } from '../schemas/rules'
import { signinSchema, type SigninFormValues } from '../schemas/signinSchema'
import styles from './AuthForm.module.css'

/** Only same-app paths are followed after sign-in (no open redirect to another site). */
const safeRedirect = (from: unknown) => (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/')

export function SignInPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [failure, setFailure] = useState<SigninErrorResult>()
  // e.g. "Password changed..." after a reset
  const arrival = location.state as Partial<SignInNotice> | null
  // Sent here because the session expired or was revoked (see expireSession)
  const [sessionEnded] = useState(wasSessionEnded)
  useEffect(() => clearSessionEnded(), [])
  const notice = failure
    ? undefined
    : typeof arrival?.notice === 'string'
      ? arrival.notice
      : sessionEnded
        ? 'Your session has ended. Sign in again to continue.'
        : undefined
  const noticeTone = typeof arrival?.notice === 'string' && arrival.tone !== 'info' ? 'success' : 'info'

  const {
    register,
    handleSubmit,
    resetField,
    setFocus,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SigninFormValues>({
    resolver: zodResolver(signinSchema),
    mode: 'onTouched',
    defaultValues: { identifier: typeof arrival?.identifier === 'string' ? arrival.identifier : '', password: '', rememberMe: false },
  })

  // carried to "Forgot password?" so the user does not type it twice
  const typedIdentifier = useWatch({ control, name: 'identifier' })

  const destination = safeRedirect((location.state as { from?: unknown } | null)?.from)
  if (getSession()) return <Navigate to={destination} replace />

  const onValid = async (values: SigninFormValues) => {
    setFailure(undefined)
    try {
      const response = await authApi.login({ identifier: values.identifier.trim(), password: values.password })
      saveSession(response, values.rememberMe)
      navigate(destination, { replace: true })
    } catch (error) {
      const result = mapSigninError(error)
      setFailure(result)
      if (result.resetPassword) {
        resetField('password')
        requestAnimationFrame(() => setFocus('password'))
      }
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Securely access the PetroVision 360 facility safety management platform.">
      <form className={styles.form} onSubmit={event => void handleSubmit(onValid)(event)} noValidate aria-label="Sign in">
        {failure && <Alert tone={failure.tone}>{failure.message}</Alert>}
        {notice && <Alert tone={noticeTone}>{notice}</Alert>}

        <div className={styles.fields}>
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
          <PasswordField
            id="password"
            label="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            required
            error={errors.password?.message}
            {...register('password')}
          />
        </div>

        <div className={styles.options}>
          <Checkbox label="Keep me signed in" {...register('rememberMe')} />
          <Link to="/forgot-password" state={{ identifier: typedIdentifier.trim() }} className={styles.textLink}>
            Forgot password?
          </Link>
        </div>

        <Button type="submit" block loading={isSubmitting} loadingText="Signing in…">
          Sign in
        </Button>

        <p className={styles.footer}>
          Don't have an account? <Link to="/sign-up">Request access</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
