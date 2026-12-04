import { useEffect, useRef } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { ArrowRightIcon, CheckIcon } from '../../../components/ui/icons'
import { AuthLayout } from '../components/AuthLayout'
import { Stepper } from '../components/Stepper'
import { APPROVER, isSignupRole } from '../roles'
import { SIGNUP_STEPS } from '../schemas/signupSchema'
import type { SignupSubmittedState } from './SignUpPage'
import styles from './SignUpSubmittedPage.module.css'

const isSubmittedState = (state: unknown): state is SignupSubmittedState =>
  typeof state === 'object' && state !== null && typeof (state as SignupSubmittedState).message === 'string'

/** Shown after POST /api/Auth/signup succeeds. The account is pending until it is approved. */
export function SignUpSubmittedPage() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => headingRef.current?.focus(), [])

  // Opened directly (bookmark, refresh in another tab): there is nothing to confirm.
  if (!isSubmittedState(state)) return <Navigate to="/sign-up" replace />

  const approver = isSignupRole(state.role) ? APPROVER[state.role] : 'an administrator'

  return (
    <AuthLayout title="Welcome to PETRO VISION" progress={<Stepper steps={SIGNUP_STEPS.map(s => s.title)} current={SIGNUP_STEPS.length} />}>
      <section className={styles.content} aria-labelledby="submitted-title">
        <div className={styles.badge} aria-hidden="true">
          <CheckIcon />
        </div>
        <h2 id="submitted-title" ref={headingRef} tabIndex={-1} className={styles.heading}>
          Request submitted
        </h2>
        <p className={styles.message}>{state.message}</p>
        <ol className={styles.steps} aria-label="What happens next">
          <li>
            <strong>1.</strong> {approver.charAt(0).toUpperCase() + approver.slice(1)} reviews your request.
          </li>
          <li>
            <strong>2.</strong> Once it is approved, sign in with your employee ID or email.
          </li>
        </ol>
        <Button block onClick={() => navigate('/sign-in')}>
          Go to sign in <ArrowRightIcon />
        </Button>
        <p className={styles.help}>Need help? Contact your facility administrator.</p>
      </section>
    </AuthLayout>
  )
}
