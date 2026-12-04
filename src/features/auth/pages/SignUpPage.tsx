import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { FormProvider, useForm, type FieldErrors } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { ArrowLeftIcon, ArrowRightIcon } from '../../../components/ui/icons'
import { authApi } from '../api/authApi'
import { mapSignupError } from '../api/signupErrors'
import { AuthLayout } from '../components/AuthLayout'
import { Stepper } from '../components/Stepper'
import { useDepartments } from '../hooks/useDepartments'
import { SIGNUP_STEPS, signupSchema, stepOfField, toSignupRequest, type SignupField, type SignupFormValues } from '../schemas/signupSchema'
import { clearSignupDraft, loadSignupDraft, saveSignupDraft } from '../signupDraft'
import { PersonalStep } from '../steps/PersonalStep'
import { ReviewStep } from '../steps/ReviewStep'
import { WorkStep } from '../steps/WorkStep'
import styles from './SignUpPage.module.css'

const LAST_STEP = SIGNUP_STEPS.length - 1

export interface SignupSubmittedState {
  message: string
  role: string
}

export function SignUpPage() {
  const navigate = useNavigate()
  const departments = useDepartments()
  const [step, setStep] = useState(0)
  const [banner, setBanner] = useState<string>()
  const headingRef = useRef<HTMLHeadingElement>(null)

  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    mode: 'onTouched', // first check when the user leaves a field, then on every change
    defaultValues: loadSignupDraft(),
  })
  const { handleSubmit, trigger, setError, setFocus, subscribe, formState: { isSubmitting } } = form

  useEffect(
    () => subscribe({ formState: { values: true }, callback: ({ values }) => saveSignupDraft(values) }),
    [subscribe],
  )

  /** Moves to a step, then focuses a field (server error) or the step heading (screen readers hear the new step). */
  const goTo = (target: number, focusField?: SignupField) => {
    setStep(target)
    requestAnimationFrame(() => {
      if (focusField) setFocus(focusField, { shouldSelect: true })
      else headingRef.current?.focus()
    })
  }

  /** Sends the user to the first step that has an error. */
  const showErrors = (fields: SignupField[]) => {
    if (fields.length === 0) return
    const target = Math.min(...fields.map(stepOfField))
    goTo(target, fields.find(f => stepOfField(f) === target))
  }

  const next = async () => {
    setBanner(undefined)
    const valid = await trigger([...SIGNUP_STEPS[step].fields], { shouldFocus: true })
    if (valid) goTo(step + 1)
  }

  const onValid = async (values: SignupFormValues) => {
    setBanner(undefined)
    try {
      const { message } = await authApi.signup(toSignupRequest(values))
      clearSignupDraft()
      navigate('/sign-up/submitted', { replace: true, state: { message, role: values.role } satisfies SignupSubmittedState })
    } catch (error) {
      const { fields, banner } = mapSignupError(error)
      const invalid = Object.keys(fields) as SignupField[]
      for (const field of invalid) setError(field, { type: 'server', message: fields[field] })
      if (fields.departmentId) departments.retry()
      setBanner(banner)
      showErrors(invalid)
    }
  }

  const onInvalid = (errors: FieldErrors<SignupFormValues>) => showErrors(Object.keys(errors) as SignupField[])

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (step === LAST_STEP) return void handleSubmit(onValid, onInvalid)(event)
    event.preventDefault() // Enter on steps 1-2 means "Next"
    void next()
  }

  return (
    <AuthLayout
      title="Welcome to PETRO VISION"
      subtitle="Request access to the PetroVision 360 facility safety management platform."
      progress={<Stepper steps={SIGNUP_STEPS.map(s => s.title)} current={step} />}
    >
      <FormProvider {...form}>
        <form className={styles.form} onSubmit={onSubmit} noValidate aria-labelledby="signup-step-title">
          <h2 id="signup-step-title" ref={headingRef} tabIndex={-1} className="visually-hidden">
            Step {step + 1} of {SIGNUP_STEPS.length}: {SIGNUP_STEPS[step].title}
          </h2>

          {banner && <Alert>{banner}</Alert>}

          {step === 0 && <PersonalStep />}
          {step === 1 && <WorkStep departments={departments} />}
          {step === 2 && <ReviewStep departments={departments.departments} onEdit={target => goTo(target)} />}

          <div className={styles.actions}>
            {step > 0 && (
              <Button type="button" variant="secondary" onClick={() => goTo(step - 1)} disabled={isSubmitting}>
                <ArrowLeftIcon /> Back
              </Button>
            )}
            {step < LAST_STEP ? (
              <Button type="submit">
                Next <ArrowRightIcon />
              </Button>
            ) : (
              <Button type="submit" loading={isSubmitting} loadingText="Submitting…">
                Submit request
              </Button>
            )}
          </div>

          <p className={styles.footer}>
            Already have an account? <Link to="/sign-in">Sign in</Link>
          </p>
        </form>
      </FormProvider>
    </AuthLayout>
  )
}
