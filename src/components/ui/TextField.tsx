import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { FieldMessage } from './FieldMessage'
import { describedBy } from './describedBy'
import styles from './Field.module.css'

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id: string
  label: string
  icon?: ReactNode
  error?: string
  hint?: string
  /** Optional button inside the field, on the right (e.g. show password). */
  action?: ReactNode
  /** Id of extra help rendered elsewhere (e.g. a password checklist), added to aria-describedby. */
  describedById?: string
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { id, label, icon, error, hint, action, describedById, required, className, ...input },
  ref,
) {
  const classes = [styles.input, icon && styles.withIcon, action && styles.withAction, className].filter(Boolean).join(' ')
  return (
    <div className={`${styles.field} ${error ? styles.invalid : ''}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {required && <span className={styles.required} aria-hidden="true">*</span>}
      </label>
      <div className={styles.control}>
        {icon && <span className={styles.icon}>{icon}</span>}
        <input
          ref={ref}
          id={id}
          className={classes}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={[describedBy(id, error, hint), describedById].filter(Boolean).join(' ') || undefined}
          {...input}
        />
        {action}
      </div>
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  )
})
