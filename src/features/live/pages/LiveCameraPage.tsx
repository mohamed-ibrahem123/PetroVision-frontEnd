import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { ArrowLeftIcon } from '../../../components/ui/icons'
import { ApiError } from '../../../lib/api/client'
import { getSession } from '../../../lib/auth/session'
import { formatTime } from '../../../lib/format'
import { useMediaToken } from '../../../lib/media/mediaToken'
import { canEditModels } from '../../configuration/access'
import { DETECTION_MODELS } from '../../configuration/models'
import type { DashboardEvent } from '../../dashboard/api/types'
import { liveApi } from '../api/liveApi'
import type { LiveCamera } from '../api/types'
import { LiveVideo } from '../components/LiveVideo'
import { useCameraOverview } from '../useLive'
import styles from '../Live.module.css'

export function LiveCameraPage() {
  const id = Number(useParams().id)
  if (!Number.isInteger(id) || id <= 0) return <Missing />
  return <CameraScreen key={id} id={id} />
}

function BackToGrid() {
  const from = (useLocation().state as { from?: unknown } | null)?.from
  return (
    <Link to={`/live-monitoring${typeof from === 'string' ? from : ''}`} className={styles.back}>
      <ArrowLeftIcon /> Back to grid
    </Link>
  )
}

function Missing() {
  return (
    <div className={styles.page}>
      <BackToGrid />
      <section className={styles.empty} role="status">
        <h1 className={styles.emptyTitle}>This camera is not here</h1>
        <p>It was removed, or it belongs to another department.</p>
      </section>
    </div>
  )
}

function CameraScreen({ id }: { id: number }) {
  const token = useMediaToken()
  const { state, reload } = useCameraOverview(id)

  if (state.status === 'missing') return <Missing />
  if (state.status === 'loading') {
    return (
      <div className={styles.page}>
        <BackToGrid />
        <p className={styles.muted} role="status">
          Loading camera…
        </p>
      </div>
    )
  }
  if (state.status === 'error') {
    return (
      <div className={styles.page}>
        <BackToGrid />
        <Alert actionLabel="Try again" onAction={reload}>
          {state.error}
        </Alert>
      </div>
    )
  }

  const { camera, latestEvents } = state.data
  const online = camera.health === 'Online'

  return (
    <div className={styles.page}>
      <div className={styles.cameraHeader}>
        <BackToGrid />
        <h1 className={styles.cameraTitle}>
          {camera.name} · {camera.location}
        </h1>
        <span className={styles.pills}>
          <span className={`${styles.pill} ${online ? styles.pillOnline : styles.pillOffline}`}>{online ? 'Online' : 'Offline'}</span>
          {camera.activeIncident && <span className={`${styles.pill} ${styles.pillIncident}`}>Incident</span>}
          {camera.openAlerts > 0 && <span className={`${styles.pill} ${styles.pillWarning}`}>Warning {camera.openAlerts}</span>}
        </span>
      </div>

      <div className={styles.cameraLayout}>
        <div className={styles.cameraMain}>
          <div className={camera.activeIncident ? styles.videoIncident : undefined}>
            <LiveVideo camera={camera} token={token} onRetry={reload} />
          </div>
          {camera.activeIncident && <IncidentCard incident={camera.activeIncident} onChanged={reload} />}
        </div>

        <aside className={styles.cameraSide}>
          <StatusPanel camera={camera} />
          <EventsPanel events={latestEvents} />
        </aside>
      </div>
    </div>
  )
}

function IncidentCard({ incident, onChanged }: { incident: DashboardEvent; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string>()
  const active = incident.status === 'Active'

  const acknowledge = async () => {
    setBusy(true)
    setFailure(undefined)
    try {
      await liveApi.acknowledgeIncident(incident.id)
      onChanged()
    } catch (error) {
      setFailure(error instanceof ApiError ? error.message : 'Could not acknowledge. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={styles.incident} aria-labelledby="incident-title">
      <div className={styles.incidentText}>
        <h2 id="incident-title" className={styles.incidentTitle}>
          Incident #{incident.id} · {incident.title.replace(' detected', '')}
          <span className={`${styles.pill} ${active ? styles.pillIncident : styles.pillWarning}`}>{incident.status}</span>
        </h2>
        <p className={styles.muted}>
          Detected {formatTime(incident.time)} · {active ? 'nobody has acknowledged it yet' : 'someone is handling it'}
        </p>
        {failure && <p className={styles.incidentError}>{failure}</p>}
      </div>
      <div className={styles.incidentActions}>
        <Link className={styles.secondaryLink} to={`/incidents/${incident.id}`}>
          Open incident
        </Link>
        {active && (
          <Button type="button" onClick={() => void acknowledge()} loading={busy} loadingText="Acknowledging…">
            Acknowledge
          </Button>
        )}
      </div>
    </section>
  )
}

function StatusPanel({ camera }: { camera: LiveCamera }) {
  const user = getSession()?.user
  const online = camera.health === 'Online'

  const modelState = (type: (typeof DETECTION_MODELS)[number]['type']) => {
    if (!camera.models.includes(type)) return { text: 'Off', tone: styles.stateOff }
    if (type === 'PPE' && camera.isMuted && camera.mutedUntil) return { text: `Paused until ${formatTime(camera.mutedUntil)}`, tone: styles.stateWarn }
    return online ? { text: 'Running', tone: styles.stateOn } : { text: 'Not running', tone: styles.stateOff }
  }

  return (
    <section className={styles.panel} aria-labelledby="status-title">
      <div className={styles.panelHeader}>
        <h2 id="status-title" className={styles.panelTitle}>
          Status
        </h2>
        {canEditModels(user) && (
          <Link to={`/configuration/cameras/${camera.id}`} className={styles.panelLink}>
            Configure
          </Link>
        )}
      </div>
      <dl className={styles.statusList}>
        <div className={styles.statusRow}>
          <dt>Camera</dt>
          <dd className={online ? styles.stateOn : styles.stateOff}>{online ? (camera.lastFps ? `Online · ${Math.round(camera.lastFps)} fps` : 'Online') : 'Offline'}</dd>
        </div>
        {DETECTION_MODELS.map(m => {
          const state = modelState(m.type)
          return (
            <div key={m.type} className={styles.statusRow}>
              <dt>{m.name} model</dt>
              <dd className={state.tone}>{state.text}</dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}

const eventHref = (e: DashboardEvent) => (e.kind === 'Incident' ? `/incidents/${e.id}` : `/alerts/${e.id}`)

function EventsPanel({ events }: { events: DashboardEvent[] }) {
  return (
    <section className={styles.panel} aria-labelledby="events-title">
      <div className={styles.panelHeader}>
        <h2 id="events-title" className={styles.panelTitle}>
          Latest events
        </h2>
      </div>
      {events.length === 0 ? (
        <p className={styles.panelEmpty}>Nothing detected on this camera yet.</p>
      ) : (
        <ul className={styles.events}>
          {events.map(e => (
            <li key={`${e.kind}-${e.id}`}>
              <Link to={eventHref(e)} className={styles.event}>
                <span className={styles.eventTime}>{formatTime(e.time)}</span>
                <span className={styles.eventText}>
                  <span className={styles.eventTitle}>{e.title}</span>
                  <span className={styles.muted}>{e.status}</span>
                </span>
                <span className={`${styles.level} ${styles[`level_${e.level}`] ?? ''}`}>{e.level === 'INCIDENT' ? 'Incident' : e.level.toLowerCase()}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
