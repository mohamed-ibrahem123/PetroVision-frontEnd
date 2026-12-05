import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { formatTime, plural } from '../../../lib/format'
import { getSession } from '../../../lib/auth/session'
import { canManageCameras, canOpenConfiguration } from '../access'
import type { Camera, DetectionType } from '../api/types'
import { AccessNotice } from '../components/AccessNotice'
import { HealthStatus } from '../components/HealthStatus'
import { DETECTION_MODELS, isWatching } from '../models'
import { useCameraList } from '../useCameras'
import styles from '../Configuration.module.css'

const SEARCH_FROM = 6

/** What one camera does for one model: watching, paused (PPE only) or not. */
function Coverage({ camera, type }: { camera: Camera; type: DetectionType }) {
  if (!isWatching(camera.models, type)) return <span className={styles.covOff}>Off</span>
  if (type === 'PPE' && camera.isMuted) {
    return (
      <span className={styles.covPaused}>
        Paused{camera.mutedUntil && <span className={styles.covDetail}> until {formatTime(camera.mutedUntil)}</span>}
      </span>
    )
  }
  return <span className={styles.covOn}>On</span>
}

const matches = (camera: Camera, query: string) => `${camera.name} ${camera.location}`.toLowerCase().includes(query.trim().toLowerCase())

export function ConfigurationPage() {
  const user = getSession()?.user
  const location = useLocation()
  const removed = (location.state as { removed?: unknown } | null)?.removed
  const { state, reload } = useCameraList()
  const [query, setQuery] = useState('')

  if (!canOpenConfiguration(user)) return <AccessNotice need="Configuration needs the Manage cameras or Edit model settings permission." />
  const canAdd = canManageCameras(user)

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>Configuration</h1>
          <p className={styles.subtitle}>
            Cameras in {user?.departmentName ?? 'your department'} and what each one watches for. The AI engine picks up changes within about 30 seconds.
          </p>
        </div>
        {canAdd && state.status === 'ready' && state.cameras.length > 0 && (
          <Link className={styles.primaryLink} to="/configuration/cameras/new">
            Add camera
          </Link>
        )}
      </header>

      {typeof removed === 'string' && <Alert tone="success">{removed} was removed. Its alerts and incidents stay in the history.</Alert>}

      {state.status === 'loading' && (
        <p className={styles.loading} role="status">
          Loading cameras…
        </p>
      )}

      {state.status === 'error' && (
        <Alert actionLabel="Try again" onAction={reload}>
          {state.error}
        </Alert>
      )}

      {state.status === 'ready' && state.cameras.length === 0 && (
        <section className={styles.empty}>
          <h2 className={styles.emptyTitle}>No cameras yet</h2>
          <p className={styles.emptyText}>
            {canAdd
              ? 'Add the first camera that watches your area, then choose what it looks for. Live monitoring opens once a camera has a detection model.'
              : 'Your manager has not added cameras yet. You can tune their detection once they do.'}
          </p>
          {canAdd && (
            <Link className={styles.primaryLink} to="/configuration/cameras/new">
              Add the first camera
            </Link>
          )}
        </section>
      )}

      {state.status === 'ready' && state.cameras.length > 0 && (
        <CameraTable cameras={state.cameras} query={query} onQuery={setQuery} stale={state.error} onRetry={reload} />
      )}
    </div>
  )
}

interface CameraTableProps {
  cameras: Camera[]
  query: string
  onQuery: (query: string) => void
  stale?: string
  onRetry: () => void
}

function CameraTable({ cameras, query, onQuery, stale, onRetry }: CameraTableProps) {
  const shown = cameras.filter(c => matches(c, query))
  const online = cameras.filter(c => c.health === 'Online').length
  const unwatched = cameras.filter(c => !c.models.some(m => m.isEnabled)).length

  return (
    <section className={styles.card} aria-labelledby="cameras-title">
      <div className={styles.cardHeader}>
        <div>
          <h2 id="cameras-title" className={styles.cardTitle}>
            Cameras
          </h2>
          <p className={styles.cardMeta}>
            {plural(cameras.length, 'camera')} · {online} online
            {unwatched > 0 && <span className={styles.metaWarning}> · {plural(unwatched, 'camera')} not watching anything</span>}
          </p>
        </div>
        {cameras.length >= SEARCH_FROM && (
          <div className={styles.search}>
            <label htmlFor="camera-search" className={styles.visuallyHidden}>
              Find a camera
            </label>
            <input
              id="camera-search"
              type="search"
              className={styles.searchInput}
              placeholder="Find by name or location"
              value={query}
              onChange={event => onQuery(event.target.value)}
            />
          </div>
        )}
      </div>

      {stale && (
        <div className={styles.cardAlert}>
          <Alert tone="warning" actionLabel="Try again" onAction={onRetry}>
            {stale} The list may be out of date.
          </Alert>
        </div>
      )}

      <table className={styles.table}>
        <caption className={styles.visuallyHidden}>Cameras and the detection each one runs</caption>
        <thead>
          <tr>
            <th scope="col">Camera</th>
            <th scope="col">Status</th>
            {DETECTION_MODELS.map(m => (
              <th scope="col" key={m.type} className={styles.covHead}>
                {m.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map(camera => (
            <tr key={camera.id}>
              <th scope="row" className={styles.cameraCell}>
                <Link to={`/configuration/cameras/${camera.id}`} className={styles.cameraLink}>
                  {camera.name}
                </Link>
                <span className={styles.cameraLocation}>{camera.location}</span>
              </th>
              <td data-label="Status">
                <HealthStatus camera={camera} />
              </td>
              {DETECTION_MODELS.map(m => (
                <td key={m.type} data-label={m.name} className={styles.covCell}>
                  <Coverage camera={camera} type={m.type} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {shown.length === 0 && (
        <p className={styles.cardNote} role="status">
          No camera matches “{query.trim()}”.
        </p>
      )}
    </section>
  )
}
