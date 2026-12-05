import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { formatTime } from '../../../lib/format'
import { AlertIcon, BellIcon, CheckIcon, TriangleAlertIcon, XIcon } from '../icons'
import styles from './Toaster.module.css'
import { dismissToast, holdToast, releaseToast, useToasts, type ToastTone } from './toastStore'

const ICON: Record<ToastTone, ReactNode> = {
  info: <BellIcon />,
  success: <CheckIcon />,
  warning: <AlertIcon />,
  danger: <TriangleAlertIcon />,
}

/** Renders the toasts pushed with pushToast(). Danger toasts interrupt screen readers, the others are polite. */
export function Toaster() {
  const toasts = useToasts()

  return (
    <ol className={styles.region} aria-label="Notifications">
      {toasts.map(toast => (
        <li
          key={toast.id}
          className={`${styles.toast} ${styles[toast.tone]}`}
          role={toast.tone === 'danger' ? 'alert' : 'status'}
          aria-label={toast.title}
          onMouseEnter={() => holdToast(toast.id)}
          onMouseLeave={() => releaseToast(toast.id)}
          onFocus={() => holdToast(toast.id)}
          onBlur={() => releaseToast(toast.id)}
        >
          <span className={styles.icon} aria-hidden="true">
            {ICON[toast.tone]}
          </span>
          <div className={styles.body}>
            <div className={styles.titleRow}>
              <span className={styles.title}>{toast.title}</span>
              {toast.count > 1 && (
                <span className={styles.count} aria-label={`${toast.count} times`}>
                  ×{toast.count}
                </span>
              )}
            </div>
            {toast.message && <p className={styles.message}>{toast.message}</p>}
            <div className={styles.meta}>
              <time dateTime={new Date(toast.at).toISOString()}>{formatTime(new Date(toast.at))}</time>
              {toast.href && (
                <Link className={styles.action} to={toast.href} onClick={() => dismissToast(toast.id)}>
                  {toast.actionLabel ?? 'View'}
                </Link>
              )}
            </div>
          </div>
          <button type="button" className={styles.close} onClick={() => dismissToast(toast.id)} aria-label={`Dismiss: ${toast.title}`}>
            <XIcon />
          </button>
        </li>
      ))}
    </ol>
  )
}
