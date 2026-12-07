import { useFormContext, useWatch } from 'react-hook-form'
import type { SignupFormValues } from '../schemas/signupSchema'
import styles from './steps.module.css'

interface ReviewStepProps {
  onEdit: (step: number) => void
}

export function ReviewStep({ onEdit }: ReviewStepProps) {
  const { control } = useFormContext<SignupFormValues>()
  const values = useWatch({ control })

  return (
    <div className={styles.summary}>
      <section className={styles.section} aria-labelledby="review-personal">
        <div className={styles.sectionHeader}>
          <h3 id="review-personal" className={styles.sectionTitle}>Account details</h3>
          <button type="button" className={styles.edit} onClick={() => onEdit(0)} aria-label="Edit account details">
            Edit
          </button>
        </div>
        <dl className={styles.list}>
          <dt>Full name</dt>
          <dd>{values.fullName?.trim()}</dd>
          <dt>Work email</dt>
          <dd>{values.email?.trim().toLowerCase()}</dd>
          <dt>Employee ID</dt>
          <dd>{values.employeeCode?.trim()}</dd>
          <dt>Password</dt>
          <dd aria-label="Set, hidden">••••••••</dd>
        </dl>
      </section>

      <p className={styles.note}>
        Your facility will review the request and assign your role and department. You can sign in after approval.
      </p>
    </div>
  )
}
