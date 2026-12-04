import { forwardRef, type InputHTMLAttributes } from 'react'
import styles from './Checkbox.module.css'

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox({ label, ...input }, ref) {
  return (
    <label className={styles.checkbox}>
      <input ref={ref} type="checkbox" {...input} />
      {label}
    </label>
  )
})
