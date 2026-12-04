import { AlertIcon } from './icons'
import styles from './Field.module.css'

interface FieldMessageProps {
  id: string
  error?: string
  hint?: string
}

/** Error (announced to screen readers) or hint under a field. Both are linked with aria-describedby. */
export function FieldMessage({ id, error, hint }: FieldMessageProps) {
  if (error) {
    return (
      <p id={`${id}-error`} className={styles.error} role="alert">
        <AlertIcon />
        <span>{error}</span>
      </p>
    )
  }
  return hint ? <p id={`${id}-hint`} className={styles.hint}>{hint}</p> : null
}
