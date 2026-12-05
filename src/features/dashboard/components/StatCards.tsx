import { Link } from 'react-router'
import { plural } from '../../../lib/format'
import type { Dashboard } from '../api/types'
import { alertBreakdown, modelList } from '../insights'
import styles from './Dashboard.module.css'

interface StatCardsProps {
  data: Dashboard
  canConfigure: boolean
}

export function StatCards({ data, canConfigure }: StatCardsProps) {
  const offline = data.camerasTotal - data.camerasOnline
  const incident = data.activeIncident
  const acknowledged = data.openIncidents - (incident ? 1 : 0)

  return (
    <section className={styles.stats} aria-label="Summary">
      <article className={styles.stat}>
        <h2 className={styles.statLabel}>Active alerts</h2>
        <p className={styles.statValue}>{data.activeAlerts}</p>
        <div className={styles.statFooter}>
          <span>{alertBreakdown(data.activeAlertsByLevel)}</span>
          <Link className={styles.statLink} to="/alerts">
            Open alerts
          </Link>
        </div>
      </article>

      <article className={`${styles.stat} ${incident ? styles.statDanger : ''}`}>
        <h2 className={styles.statLabel}>Open incidents</h2>
        <p className={`${styles.statValue} ${incident ? styles.statValueDanger : ''}`}>{data.openIncidents}</p>
        <div className={styles.statFooter}>
          {incident ? (
            <span className={`${styles.chip} ${styles.chipDanger}`}>{incident.description.split(' · ')[0]} · Active</span>
          ) : data.openIncidents > 0 ? (
            <span className={`${styles.chip} ${styles.chipMuted}`}>{acknowledged} acknowledged</span>
          ) : (
            <span className={`${styles.chip} ${styles.chipOk}`}>None</span>
          )}
          <Link className={styles.statLink} to="/incidents">
            Open incidents
          </Link>
        </div>
      </article>

      <article className={styles.stat}>
        <h2 className={styles.statLabel}>Models running</h2>
        <p className={styles.statValue}>{data.modelsRunning}</p>
        <div className={styles.statFooter}>
          <span>{data.modelTypes.length ? modelList(data.modelTypes) : 'None running'}</span>
          {canConfigure && (
            <Link className={styles.statLink} to="/configuration">
              Configure
            </Link>
          )}
        </div>
      </article>

      <article className={styles.stat}>
        <h2 className={styles.statLabel}>Cameras online</h2>
        <p className={styles.statValue}>
          {data.camerasOnline}
          <span className={styles.statTotal} aria-hidden="true">/{data.camerasTotal}</span>
          <span className="visually-hidden"> of {data.camerasTotal}</span>
        </p>
        <div className={styles.statFooter}>
          <span>{data.camerasTotal === 0 ? 'No cameras yet' : offline > 0 ? `${plural(offline, 'camera')} offline` : 'All cameras healthy'}</span>
          <Link className={styles.statLink} to="/live-monitoring">
            Live monitoring
          </Link>
        </div>
      </article>
    </section>
  )
}
