import type { ReactNode } from 'react'
import { AlertIcon, CheckIcon } from './icons'
import styles from './Alert.module.css'

interface AlertProps {
  tone?: 'danger' | 'warning' | 'success' | 'info'
  children: ReactNode
  actionLabel?: string
  onAction?: () => void
}

/**
 * A form-level message. Problems (danger, warning) interrupt screen readers right away;
 * confirmations (success, info) are announced politely.
 */
export function Alert({ tone = 'danger', children, actionLabel, onAction }: AlertProps) {
  const urgent = tone === 'danger' || tone === 'warning'
  return (
    <div className={`${styles.alert} ${styles[tone]}`} role={urgent ? 'alert' : 'status'}>
      {tone === 'success' ? <CheckIcon /> : <AlertIcon />}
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
