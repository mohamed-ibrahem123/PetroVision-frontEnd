import { Link } from 'react-router'
import { formatTime } from '../../../lib/format'
import type { DashboardCamera } from '../api/types'
import { modelList } from '../insights'
import styles from './Dashboard.module.css'

function state(camera: DashboardCamera) {
  if (camera.health === 'Offline') {
    return { dot: styles.dotOffline, text: camera.lastSeenAt ? `offline · last seen ${formatTime(camera.lastSeenAt)}` : 'offline · never connected' }
  }
  return camera.isMuted
    ? { dot: styles.dotMuted, text: camera.mutedUntil ? `online · PPE paused until ${formatTime(camera.mutedUntil)}` : 'online · PPE paused' }
    : { dot: styles.dotOnline, text: 'online' }
}

export function CameraHealthCard({ cameras }: { cameras: DashboardCamera[] }) {
  return (
    <section className={styles.card} aria-labelledby="camera-health">
      <header className={styles.cardHeader}>
        <h2 id="camera-health" className={styles.cardTitle}>
          Camera health
        </h2>
        <Link className={styles.cardLink} to="/live-monitoring">
          Open monitoring
        </Link>
      </header>
      {cameras.length === 0 ? (
        <p className={styles.cardNote}>No cameras in this department yet.</p>
      ) : (
        <ul className={styles.cameras}>
          {cameras.map(camera => {
            const s = state(camera)
            return (
              <li key={camera.id} className={styles.camera}>
                <span className={`${styles.cameraDot} ${s.dot}`} aria-hidden="true" />
                <span className={styles.cameraName}>
                  {camera.name}
                  <span className={styles.cameraState}>{s.text}</span>
                </span>
                <span className={styles.cameraModels}>
                  {camera.location} · {camera.models.length ? `Models: ${modelList(camera.models)}` : 'No models'}
                </span>
                {camera.isMuted && camera.muteReason && <span className={styles.cameraModels}>Reason: {camera.muteReason}</span>}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
