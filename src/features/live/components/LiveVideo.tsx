import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { RefreshIcon } from '../../../components/ui/icons'
import { formatClock, formatTime } from '../../../lib/format'
import { mediaUrl } from '../../../lib/media/mediaToken'
import { liveApi } from '../api/liveApi'
import type { LiveCamera } from '../api/types'
import styles from '../Live.module.css'

const pageVisible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden'

/**
 * One camera's annotated video (MJPEG relayed by the API at 12 fps). The stream is dropped while the browser tab
 * is in the background and opened again when it is back, so a forgotten tab does not keep a video running.
 */
export function LiveVideo({ camera, token, onRetry }: { camera: LiveCamera; token: string | undefined; onRetry: () => void }) {
  const [inFront, setInFront] = useState(pageVisible)
  const [attempt, setAttempt] = useState(0)
  const [failedAttempt, setFailedAttempt] = useState<number>()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const onChange = () => setInFront(pageVisible())
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const online = camera.health === 'Online'
  const failed = failedAttempt === attempt
  const playing = online && camera.hasLiveView && !!token && inFront && !failed

  if (!online || !camera.hasLiveView || failed) {
    return (
      <div className={`${styles.video} ${styles.videoDown}`} role="status">
        <p className={styles.videoDownTitle}>Camera feed unavailable</p>
        <p className={styles.videoDownText}>
          {!online
            ? camera.lastSeenAt
              ? `${camera.name} is offline. Last seen ${formatTime(camera.lastSeenAt)}.`
              : `${camera.name} has not reported yet.`
            : !camera.hasLiveView
              ? 'This camera has no live view.'
              : 'The live view could not be opened.'}
        </p>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setAttempt(a => a + 1)
            onRetry() // the camera may be back: ask again
          }}
        >
          <RefreshIcon /> Retry connection
        </Button>
      </div>
    )
  }

  return (
    <div className={styles.video}>
      {playing && (
        <img
          key={attempt}
          className={styles.videoImg}
          src={mediaUrl(liveApi.livePath(camera.id), token!, { attempt })}
          alt={`Live view of ${camera.name}`}
          onError={() => setFailedAttempt(attempt)}
        />
      )}
      <span className={styles.liveBadge}>
        <span className={styles.liveDot} aria-hidden="true" /> live
      </span>
      <span className={styles.pictureTime}>{formatClock(now)}</span>
    </div>
  )
}
