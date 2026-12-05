import type { Dashboard } from '../api/types'
import { availability, safetySummary } from '../insights'
import styles from './Dashboard.module.css'

export function SafetyActivity({ data, wide }: { data: Dashboard; wide: boolean }) {
  const summary = safetySummary(data)
  const percent = availability(data.camerasOnline, data.camerasTotal)
  const meterTone = percent >= 80 ? '' : percent >= 50 ? styles.meterWarning : styles.meterDanger

  return (
    <section className={`${styles.card} ${wide ? styles.wide : ''}`} aria-labelledby="safety-activity">
      <header className={`${styles.cardHeader} ${styles.cardHeaderRule}`}>
        <h2 id="safety-activity" className={styles.cardTitle}>
          Safety activity
        </h2>
      </header>
      <div className={styles.safety}>
        <p
          className={`${styles.summary} ${summary.tone === 'warning' ? styles.summaryWarning : summary.tone === 'danger' ? styles.summaryDanger : ''}`}
        >
          {summary.text}
        </p>
        <div>
          <span id="availability-label" className={styles.meterLabel}>
            Camera availability
          </span>
          <div className={styles.meterRow}>
            <div
              className={styles.meter}
              role="meter"
              aria-labelledby="availability-label"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-valuetext={`${percent}%, ${data.camerasOnline} of ${data.camerasTotal} cameras online`}
            >
              <div className={`${styles.meterFill} ${meterTone}`} style={{ width: `${percent}%` }} />
            </div>
            <span className={styles.meterValue}>{percent}%</span>
          </div>
        </div>
      </div>
    </section>
  )
}
