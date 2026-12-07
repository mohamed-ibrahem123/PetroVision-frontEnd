import { useFormContext, useFormState, useWatch } from 'react-hook-form'
import { IdCardIcon, MailIcon, UserIcon } from '../../../components/ui/icons'
import { PasswordField } from '../../../components/ui/PasswordField'
import { TextField } from '../../../components/ui/TextField'
import { PasswordRequirements } from '../components/PasswordRequirements'
import { LIMITS } from '../schemas/rules'
import type { SignupFormValues } from '../schemas/signupSchema'
import styles from './steps.module.css'

export function PersonalStep() {
  const { register, control, getValues, trigger } = useFormContext<SignupFormValues>()
  // Subscribe here: the page does not re-render this step when only the errors change.
  const { errors } = useFormState({ control })
  const password = useWatch({ control, name: 'password' })

  return (
    <div className={styles.fields}>
      <TextField
        id="fullName"
        label="Full name"
        icon={<UserIcon />}
        placeholder="Enter your full name"
        autoComplete="name"
        maxLength={LIMITS.fullNameMax}
        required
        error={errors.fullName?.message}
        {...register('fullName')}
      />
      <TextField
        id="email"
        type="email"
        label="Work email"
        icon={<MailIcon />}
        placeholder="name@company.com"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={LIMITS.emailMax}
        required
        error={errors.email?.message}
        {...register('email')}
      />
      <TextField
        id="employeeCode"
        label="Employee ID"
        icon={<IdCardIcon />}
        placeholder="e.g. EMP-1001"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={LIMITS.employeeCodeMax}
        required
        hint="Use the ID on your company badge."
        error={errors.employeeCode?.message}
        {...register('employeeCode')}
      />
      <div className={styles.passwordGroup}>
        <PasswordField
          id="password"
          label="Password"
          placeholder="Create a password"
          autoComplete="new-password"
          required
          error={errors.password?.message}
          describedById="password-requirements"
          {...register('password', {
            // keep "passwords do not match" in sync once the confirmation has been typed
            onChange: () => {
              if (getValues('confirmPassword')) void trigger('confirmPassword')
            },
          })}
        />
        <PasswordRequirements id="password-requirements" password={password} />
      </div>
      <PasswordField
        id="confirmPassword"
        label="Confirm password"
        placeholder="Re-enter your password"
        autoComplete="new-password"
        required
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
    </div>
  )
}
