import { useState } from 'react'
import { Link } from 'react-router'
import { AlertIcon } from '../../../components/ui/icons'
import { ApiError } from '../../../lib/api/client'
import { formatTime } from '../../../lib/format'
import { dashboardApi } from '../api/dashboardApi'
import type { DashboardEvent } from '../api/types'
import { scheduleDashboardRefresh } from '../dashboardStore'
import styles from './IncidentBanner.module.css'

/** Red bar for the newest incident nobody has acknowledged yet. Disappears once someone acknowledges it. */
export function IncidentBanner({ incident }: { incident: DashboardEvent }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const acknowledge = async () => {
    setBusy(true)
    setError(undefined)
    try {
      await dashboardApi.acknowledgeIncident(incident.id)
    } catch (e) {
      // e.g. a colleague acknowledged it a second earlier: the refresh below shows the current state
      setError(e instanceof ApiError ? e.message : 'Could not acknowledge the incident. Try again.')
    } finally {
      setBusy(false)
      scheduleDashboardRefresh(0)
    }
  }

  return (
    <section className={styles.banner} role="alert" aria-label="Active incident">
      <p className={styles.text}>
        <span className={styles.label}>
          <AlertIcon /> INCIDENT
        </span>
        <span className={styles.detail}>
          {incident.title} · {incident.description} · {formatTime(incident.time)}
        </span>
      </p>
      <div className={styles.actions}>
        <Link className={styles.view} to={`/incidents/${incident.id}`}>
          View
        </Link>
        <button type="button" className={styles.ack} onClick={() => void acknowledge()} disabled={busy}>
          {busy ? 'Acknowledging…' : 'Acknowledge'}
        </button>
      </div>
      {error && <p className={styles.error}>{error}</p>}
    </section>
  )
}
