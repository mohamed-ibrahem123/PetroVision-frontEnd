import type { AlertLevel, AlertStatus } from './alertsApi'
import styles from './Alerts.module.css'

export function AlertBadge({ value }: { value: AlertLevel | AlertStatus }) {
  return <span className={`${styles.badge} ${styles[value]}`}>{value}</span>
}
