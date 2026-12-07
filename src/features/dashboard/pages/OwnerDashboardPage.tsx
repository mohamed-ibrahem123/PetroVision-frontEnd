import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { CheckIcon } from '../../../components/ui/icons'
import { ApiError } from '../../../lib/api/client'
import { formatTime, plural } from '../../../lib/format'
import { acquireRealtimeConnection, subscribeToEvents } from '../../../lib/realtime/realtime'
import { dashboardApi } from '../api/dashboardApi'
import type { IncidentStatus, OwnerDashboard } from '../api/types'
import { availability } from '../insights'
import styles from '../components/Dashboard.module.css'

const STATUS_CHIP: Record<IncidentStatus, string> = {
  Active: styles.chipDanger,
  Acknowledged: styles.chipMuted,
  Closed: styles.chipOk,
}

/** Owner: every department. No Figma screen; built from the same parts as the department dashboard. */
export function OwnerDashboardPage() {
  const [data, setData] = useState<OwnerDashboard>()
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const load = () =>
      dashboardApi
        .getOwner(controller.signal)
        .then(result => {
          setData(result)
          setError(undefined)
        })
        .catch((e: unknown) => {
          if (!controller.signal.aborted) setError(e instanceof ApiError ? e.message : 'Could not load the dashboard.')
        })

    void load()
    // The owner's connection is in the "owners" group: new and updated incidents arrive here.
    const release = acquireRealtimeConnection()
    let timer: ReturnType<typeof setTimeout> | undefined
    const stop = subscribeToEvents(() => {
      clearTimeout(timer)
      timer = setTimeout(() => void load(), 400)
    })
    const poll = setInterval(() => void load(), 60_000)
    return () => {
      controller.abort()
      release()
      stop()
      clearTimeout(timer)
      clearInterval(poll)
    }
  }, [attempt])

  if (!data) {
    return error ? (
      <div className={styles.page}>
        <h1 className={styles.title}>Dashboard</h1>
        <Alert actionLabel="Try again" onAction={() => setAttempt(a => a + 1)}>
          {error}
        </Alert>
      </div>
    ) : (
      <div className={styles.page} aria-busy="true" aria-label="Loading the dashboard">
        <div className={styles.stats}>
          {[0, 1, 2, 3].map(i => (
            <div key={i} className={styles.skeleton} style={{ height: 166 }} />
          ))}
        </div>
      </div>
    )
  }

  const devicePercent = availability(data.devicesOnline, data.devicesTotal)

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.subtitle}>All departments · {plural(data.departments, 'department')}</p>
        </div>
      </header>

      {error && <Alert tone="warning">Could not refresh: {error}</Alert>}

      <section className={styles.stats} aria-label="Summary">
        <article className={`${styles.stat} ${data.incidentsRequiringAttention > 0 ? styles.statDanger : ''}`}>
          <h2 className={styles.statLabel}>Incidents needing attention</h2>
          <p className={`${styles.statValue} ${data.incidentsRequiringAttention > 0 ? styles.statValueDanger : ''}`}>
            {data.incidentsRequiringAttention}
          </p>
          <div className={styles.statFooter}>
            <span>Not yet acknowledged</span>
          </div>
        </article>
        <article className={styles.stat}>
          <h2 className={styles.statLabel}>Incidents recorded</h2>
          <p className={styles.statValue}>{data.majorIncidents}</p>
          <div className={styles.statFooter}>
            <span>All time, every department</span>
          </div>
        </article>
        <article className={styles.stat}>
          <h2 className={styles.statLabel}>Cameras online</h2>
          <p className={styles.statValue}>
            {data.devicesOnline}
            <span className={styles.statTotal} aria-hidden="true">
              /{data.devicesTotal}
            </span>
            <span className="visually-hidden"> of {data.devicesTotal}</span>
          </p>
          <div className={styles.statFooter}>
            <span>{devicePercent}% available</span>
          </div>
        </article>
        <article className={styles.stat}>
          <h2 className={styles.statLabel}>Account requests</h2>
          <p className={styles.statValue}>{data.pendingRequests}</p>
          <div className={styles.statFooter}>
            <span>{data.pendingRequests ? 'Pending review' : 'None waiting'}</span>
            <Link className={styles.statLink} to="/team/sign-ups">
              Review
            </Link>
          </div>
        </article>
      </section>

      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="recent-incidents">
          <header className={`${styles.cardHeader} ${styles.cardHeaderRule}`}>
            <h2 id="recent-incidents" className={styles.cardTitle}>
              Recent incidents
            </h2>
          </header>
          {data.recentIncidents.length === 0 ? (
            <p className={styles.allGood}>
              <CheckIcon /> No incidents recorded
            </p>
          ) : (
            <ol className={styles.events}>
              {data.recentIncidents.map(incident => (
                <li key={incident.id} className={styles.event}>
                  <time className={styles.eventTime} dateTime={incident.time}>
                    {formatTime(incident.time)}
                  </time>
                  <span className={styles.eventText}>
                    <span className={styles.eventTitle}>{incident.type === 'Other' ? 'Incident reported' : `${incident.type} detected`}</span>
                    <span className={styles.eventMeta}>
                      {incident.camera} · {incident.department}
                    </span>
                  </span>
                  <span className={`${styles.chip} ${STATUS_CHIP[incident.status]}`}>{incident.status}</span>
                  <Link className={styles.softButton} to={`/incidents/${incident.id}`} aria-label={`Open incident #${incident.id}`}>View</Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className={styles.card} aria-labelledby="manager-requests">
          <header className={`${styles.cardHeader} ${styles.cardHeaderRule}`}>
            <h2 id="manager-requests" className={styles.cardTitle}>
              Needs your attention
            </h2>
          </header>
          {data.managerRequests.length === 0 ? (
            <p className={styles.allGood}>
              <CheckIcon /> Nothing needs your attention
            </p>
          ) : (
            <ul className={styles.attention}>
              {data.managerRequests.map(request => (
                <li key={request.userId} className={styles.attentionItem}>
                  <span>
                    <span className={styles.attentionTitle}>{request.applicant}</span>
                    <br />
                    <span className={styles.attentionText}>{request.department === '—' ? 'Unassigned' : request.department}</span>
                  </span>
                  <Link className={styles.softButton} to={`/team/sign-ups/${request.userId}`} aria-label={`Review ${request.applicant}`}>
                    Review
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
