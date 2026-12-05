import { formatTime } from '../../../lib/format'
import type { Camera } from '../api/types'
import styles from '../Configuration.module.css'

/** "Online", or "Offline · last seen 14:02" / "Offline · not reported yet". */
export function HealthStatus({ camera }: { camera: Pick<Camera, 'health' | 'lastSeenAt'> }) {
  const online = camera.health === 'Online'
  return (
    <span className={styles.health}>
      <span className={`${styles.dot} ${online ? styles.dotOnline : styles.dotOffline}`} aria-hidden="true" />
      <span>
        {online ? 'Online' : 'Offline'}
        {!online && (
          <span className={styles.healthDetail}>
            {camera.lastSeenAt ? ` · last seen ${formatTime(camera.lastSeenAt)}` : ' · not reported yet'}
          </span>
        )}
      </span>
    </span>
  )
}
