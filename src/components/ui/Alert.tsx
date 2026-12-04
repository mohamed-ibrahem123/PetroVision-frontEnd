import type { ReactNode } from 'react'
import { AlertIcon } from './icons'
import styles from './Alert.module.css'

interface AlertProps {
  tone?: 'danger' | 'warning'
  children: ReactNode
  actionLabel?: string
  onAction?: () => void
}

/** A form-level message (server down, rate limited...). Announced immediately by screen readers. */
export function Alert({ tone = 'danger', children, actionLabel, onAction }: AlertProps) {
  return (
    <div className={`${styles.alert} ${styles[tone]}`} role="alert">
      <AlertIcon />
      <div className={styles.body}>
        <div>{children}</div>
        {actionLabel && onAction && (
          <button type="button" className={styles.action} onClick={onAction}>
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  )
}
