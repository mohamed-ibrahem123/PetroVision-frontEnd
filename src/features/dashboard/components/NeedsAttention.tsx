import { Link } from 'react-router'
import { CheckIcon } from '../../../components/ui/icons'
import { formatTime, plural } from '../../../lib/format'
import type { Dashboard } from '../api/types'
import { mutedCameras, offlineCameras } from '../insights'
import styles from './Dashboard.module.css'

const MAX_CAMERAS = 3

/** Managers: requests waiting for them and cameras that stopped reporting. */
export function NeedsAttention({ data }: { data: Dashboard }) {
  const attention = data.attention
  const offline = offlineCameras(data.cameras)
  const items: { key: string; title: string; text: string; to: string; action: string }[] = []

  if (attention && attention.pendingSignups > 0) {
    items.push({
      key: 'signups',
      title: 'Sign-up requests',
      text: `${attention.pendingSignups} waiting for approval`,
      to: '/team/sign-ups',
      action: 'Review',
    })
  }
  if (attention && attention.pendingCameraRequests > 0) {
    const names = attention.cameraRequesters.join(', ')
    items.push({
      key: 'camera-requests',
      title: 'Camera requests',
      text: `${plural(attention.pendingCameraRequests, 'request')}${names ? ` from ${names}` : ''}`,
      to: '/team/camera-requests',
      action: 'Review',
    })
  }
  for (const camera of offline.slice(0, MAX_CAMERAS)) {
    items.push({
      key: `camera-${camera.id}`,
      title: `${camera.name} offline`,
      text: camera.lastSeenAt ? `No signal since ${formatTime(camera.lastSeenAt)}` : 'Has not connected yet',
      to: `/live-monitoring/${camera.id}`,
      action: 'Open',
    })
  }
  // A paused camera is reduced protection: the manager should see it until it ends.
  for (const camera of mutedCameras(data.cameras)) {
    items.push({
      key: `muted-${camera.id}`,
      title: `${camera.name}: PPE alerts paused`,
      text: `${camera.mutedUntil ? `Until ${formatTime(camera.mutedUntil)}` : 'Paused'}${camera.muteReason ? ` · ${camera.muteReason}` : ''}`,
      to: `/configuration/cameras/${camera.id}`,
      action: 'Open',
    })
  }
  if (offline.length > MAX_CAMERAS) {
    items.push({
      key: 'more-cameras',
      title: `${plural(offline.length - MAX_CAMERAS, 'more camera')} offline`,
      text: 'See every camera in live monitoring',
      to: '/live-monitoring',
      action: 'Open',
    })
  }

  return (
    <section className={styles.card} aria-labelledby="needs-attention">
      <header className={`${styles.cardHeader} ${styles.cardHeaderRule}`}>
        <h2 id="needs-attention" className={styles.cardTitle}>
          Needs your attention
        </h2>
      </header>
      {items.length === 0 ? (
        <p className={styles.allGood}>
          <CheckIcon /> Nothing needs your attention
        </p>
      ) : (
        <ul className={styles.attention}>
          {items.map(item => (
            <li key={item.key} className={styles.attentionItem}>
              <span>
                <span className={styles.attentionTitle}>{item.title}</span>
                <br />
                <span className={styles.attentionText}>{item.text}</span>
              </span>
              <Link className={styles.softButton} to={item.to} aria-label={`${item.action}: ${item.title}`}>
                {item.action}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
