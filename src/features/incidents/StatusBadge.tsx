import type { IncidentStatus } from '../dashboard/api/types'
import styles from './Incidents.module.css'

export function StatusBadge({ status }: { status: IncidentStatus }) {
  return <span className={`${styles.badge} ${styles[status]}`}>{status}</span>
}
