import { Link } from 'react-router'
import { formatTime } from '../../../lib/format'
import type { DashboardCamera } from '../api/types'
import { modelList } from '../insights'
import styles from './Dashboard.module.css'

const paused = (camera: DashboardCamera) =>
  camera.isMuted ? (camera.mutedUntil ? ` · PPE paused until ${formatTime(camera.mutedUntil)}` : ' · PPE paused') : ''

// Offline wins the dot (nothing is watched), but a mute is still shown: the camera comes back with PPE paused.
function state(camera: DashboardCamera) {
  if (camera.health === 'Offline') {
    const seen = camera.lastSeenAt ? `last seen ${formatTime(camera.lastSeenAt)}` : 'never connected'
    return { dot: styles.dotOffline, text: `offline · ${seen}${paused(camera)}` }
  }
  return camera.isMuted ? { dot: styles.dotMuted, text: `online${paused(camera)}` } : { dot: styles.dotOnline, text: 'online' }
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
