import { forwardRef, type ReactNode, type SelectHTMLAttributes } from 'react'
import { ChevronDownIcon } from './icons'
import { FieldMessage } from './FieldMessage'
import styles from './Field.module.css'

export interface SelectOption {
  value: string
  label: string
}

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  id: string
  label: string
  placeholder: string
  options: SelectOption[]
  error?: string
  hint?: ReactNode
}

// A native <select>: keyboard, screen readers and mobile pickers work without extra code.
export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { id, label, placeholder, options, error, hint, required, ...select },
  ref,
) {
  return (
    <div className={`${styles.field} ${error ? styles.invalid : ''}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {required && <span className={styles.required} aria-hidden="true">*</span>}
      </label>
      <div className={styles.control}>
        <select
          ref={ref}
          id={id}
          className={`${styles.input} ${styles.select}`}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          {...select}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDownIcon className={styles.chevron} />
      </div>
      {error ? <FieldMessage id={id} error={error} /> : hint ? <div id={`${id}-hint`} className={styles.hint}>{hint}</div> : null}
    </div>
  )
})
