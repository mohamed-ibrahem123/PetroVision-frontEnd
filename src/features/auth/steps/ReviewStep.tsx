import { useFormContext, useWatch } from 'react-hook-form'
import type { Department } from '../api/types'
import { APPROVER, ROLE_LABEL, isSignupRole } from '../roles'
import type { SignupFormValues } from '../schemas/signupSchema'
import styles from './steps.module.css'

interface ReviewStepProps {
  departments: Department[]
  onEdit: (step: number) => void
}

export function ReviewStep({ departments, onEdit }: ReviewStepProps) {
  const { control } = useFormContext<SignupFormValues>()
  const values = useWatch({ control })
  const role = values.role && isSignupRole(values.role) ? values.role : undefined
  const department = departments.find(d => String(d.id) === values.departmentId)?.name ?? '—'

  return (
    <div className={styles.summary}>
      <section className={styles.section} aria-labelledby="review-personal">
        <div className={styles.sectionHeader}>
          <h3 id="review-personal" className={styles.sectionTitle}>Personal information</h3>
          <button type="button" className={styles.edit} onClick={() => onEdit(0)} aria-label="Edit personal information">
            Edit
          </button>
        </div>
        <dl className={styles.list}>
          <dt>Full name</dt>
          <dd>{values.fullName?.trim()}</dd>
          <dt>Work email</dt>
          <dd>{values.email?.trim().toLowerCase()}</dd>
          <dt>Password</dt>
          <dd aria-label="Set, hidden">••••••••</dd>
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="review-work">
        <div className={styles.sectionHeader}>
          <h3 id="review-work" className={styles.sectionTitle}>Work details</h3>
          <button type="button" className={styles.edit} onClick={() => onEdit(1)} aria-label="Edit work details">
            Edit
          </button>
        </div>
        <dl className={styles.list}>
          <dt>Employee ID</dt>
          <dd>{values.employeeCode?.trim()}</dd>
          <dt>Role</dt>
          <dd>{role ? ROLE_LABEL[role] : '—'}</dd>
          <dt>Department</dt>
          <dd>{department}</dd>
        </dl>
      </section>

      <p className={styles.note}>
        Your request will be reviewed by {role ? APPROVER[role] : 'an administrator'}. You can sign in once it is approved.
      </p>
    </div>
  )
}
