import { Link } from 'react-router'
import { ArrowRightIcon, ShieldCheckIcon } from '../../../components/ui/icons'
import { formatTime } from '../../../lib/format'
import type { DashboardEvent, EventLevel } from '../api/types'
import { LEVEL_LABEL } from '../insights'
import styles from './Dashboard.module.css'

const PILL: Record<EventLevel, string> = {
  LOW: styles.pillLow,
  MEDIUM: styles.pillMedium,
  HIGH: styles.pillHigh,
  INCIDENT: styles.pillIncident,
}

const isOpen = (e: DashboardEvent) => e.status === 'New' || e.status === 'Active'
const linkTo = (e: DashboardEvent) => (e.kind === 'Incident' ? `/incidents/${e.id}` : `/alerts/${e.id}`)

export function LatestEvents({ events }: { events: DashboardEvent[] }) {
  return (
    <section className={styles.card} aria-labelledby="latest-events">
      <header className={`${styles.cardHeader} ${styles.cardHeaderRule}`}>
        <h2 id="latest-events" className={styles.cardTitle}>
          Latest events
        </h2>
        <Link className={styles.cardLink} to="/alerts">
          View all <ArrowRightIcon />
        </Link>
      </header>

      {events.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyIcon} aria-hidden="true">
            <ShieldCheckIcon />
          </span>
          <p className={styles.emptyTitle}>No events yet</p>
          <p className={styles.emptyText}>Everything looks fine. New alerts and incidents from your cameras will appear here.</p>
          <Link className={styles.outlineButton} to="/live-monitoring">
            Open live monitoring
          </Link>
        </div>
      ) : (
        <ol className={styles.events}>
          {events.map(e => (
            <li key={`${e.kind}-${e.id}`} className={`${styles.event} ${isOpen(e) ? '' : styles.handled}`}>
              <time className={styles.eventTime} dateTime={e.time}>
                {formatTime(e.time)}
              </time>
              <span className={styles.eventText}>
                <span className={styles.eventTitle}>{e.title}</span>
                <span className={styles.eventMeta}>
                  {e.description}
                  {isOpen(e) ? '' : ` · ${e.status}`}
                </span>
              </span>
              <span className={`${styles.pill} ${PILL[e.level]}`}>{LEVEL_LABEL[e.level]}</span>
              <Link className={styles.eventLink} to={linkTo(e)} aria-label={`View ${e.title}, ${e.description}`}>
                View
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
