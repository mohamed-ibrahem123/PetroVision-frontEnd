import { useEffect, useRef, useState } from 'react'
import { formatClock } from '../../../lib/format'
import { mediaUrl } from '../../../lib/media/mediaToken'
import { liveApi } from '../api/liveApi'
import styles from '../Live.module.css'

interface SnapshotImageProps {
  cameraId: number
  cameraName: string
  token: string | undefined
  /** Online and with a live view: otherwise nothing is asked for. */
  active: boolean
  intervalMs?: number
}

const pageVisible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden'

/**
 * The camera's latest picture, refreshed every couple of seconds, but only while the tile is on screen and
 * the browser tab is in front: a grid scrolled out of view, or a tab in the background, costs nothing.
 * The next picture is loaded off screen and swapped in when ready, so tiles never flash blank.
 */
export function SnapshotImage({ cameraId, cameraName, token, active, intervalMs = 2000 }: SnapshotImageProps) {
  const box = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(typeof IntersectionObserver === 'undefined')
  const [inFront, setInFront] = useState(pageVisible)
  const [tick, setTick] = useState(0)
  const [shown, setShown] = useState<{ src: string; at: number }>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const element = box.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? false), { rootMargin: '100px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const onChange = () => setInFront(pageVisible())
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])

  const running = active && !!token && inView && inFront

  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setTick(t => t + 1), intervalMs)
    return () => clearInterval(timer)
  }, [running, intervalMs])

  useEffect(() => {
    if (!running || !token) return
    const next = mediaUrl(liveApi.snapshotPath(cameraId), token, { t: tick })
    const image = new Image()
    let current = true
    image.onload = () => {
      if (!current) return
      setShown({ src: next, at: Date.now() })
      setFailed(false)
    }
    image.onerror = () => {
      if (current) setFailed(true)
    }
    image.src = next
    return () => {
      current = false
      image.onload = image.onerror = null
    }
  }, [running, token, cameraId, tick])

  return (
    <div ref={box} className={styles.picture}>
      {active && shown && !failed ? (
        <>
          <img className={styles.pictureImg} src={shown.src} alt={`Latest picture from ${cameraName}`} />
          <span className={styles.liveBadge}>
            <span className={styles.liveDot} aria-hidden="true" /> live
          </span>
          <span className={styles.pictureTime}>{formatClock(new Date(shown.at))}</span>
        </>
      ) : active && failed ? (
        <span className={styles.pictureNote}>No picture right now</span>
      ) : active ? (
        <span className={styles.pictureNote} aria-hidden="true" />
      ) : null}
    </div>
  )
}
