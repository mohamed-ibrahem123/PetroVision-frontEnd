import { Link } from 'react-router'
import { formatTime } from '../../../lib/format'
import { modelName } from '../../configuration/models'
import type { LiveCamera } from '../api/types'
import { SnapshotImage } from './SnapshotImage'
import styles from '../Live.module.css'

interface CameraTileProps {
  camera: LiveCamera
  token: string | undefined
  /** The grid's query string, so "Back to grid" returns to the same page and filter. */
  from: string
}

/** What needs attention first decides the tile's frame: incident, then warning, then offline. */
const tileTone = (c: LiveCamera) =>
  c.activeIncident ? 'incident' : c.openAlerts > 0 ? 'warning' : c.health === 'Offline' ? 'offline' : 'normal'

export function CameraTile({ camera, token, from }: CameraTileProps) {
  const online = camera.health === 'Online'
  const tone = tileTone(camera)

  return (
    <li className={`${styles.tile} ${styles[`tile_${tone}`]}`}>
      <Link to={`/live-monitoring/${camera.id}`} state={{ from }} className={styles.tileLink}>
        <div className={styles.tileMedia}>
          {online ? (
            camera.hasLiveView ? (
              <SnapshotImage cameraId={camera.id} cameraName={camera.name} token={token} active />
            ) : (
              <span className={styles.pictureNote}>No live view</span>
            )
          ) : (
            <span className={styles.offlineNote}>
              <strong>Offline</strong>
              <span>{camera.lastSeenAt ? `Last seen ${formatTime(camera.lastSeenAt)} · reconnecting…` : 'Not reported yet'}</span>
            </span>
          )}
        </div>

        <div className={styles.tileBody}>
          <div className={styles.tileText}>
            <span className={styles.tileName}>{camera.name}</span>
            <span className={styles.tileMeta}>{camera.location}</span>
            <span className={styles.tileMeta}>
              {camera.models.length ? `Models: ${camera.models.map(modelName).join(', ')}` : 'No detection on'}
            </span>
          </div>
          <span className={styles.pills}>
            <span className={`${styles.pill} ${online ? styles.pillOnline : styles.pillOffline}`}>{online ? 'Online' : 'Offline'}</span>
            {camera.activeIncident && <span className={`${styles.pill} ${styles.pillIncident}`}>Incident</span>}
            {camera.openAlerts > 0 && (
              <span className={`${styles.pill} ${styles.pillWarning}`} aria-label={`${camera.openAlerts} unhandled alerts`}>
                Warning {camera.openAlerts}
              </span>
            )}
            {camera.isMuted && <span className={`${styles.pill} ${styles.pillMuted}`}>PPE paused</span>}
          </span>
        </div>
      </Link>
    </li>
  )
}
