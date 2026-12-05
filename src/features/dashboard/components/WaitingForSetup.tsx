import { VideoIcon } from '../../../components/ui/icons'
import styles from './Setup.module.css'

/** Agents, until their manager has a camera running a model. The store refreshes on CamerasChanged. */
export function WaitingForSetup({ department }: { department: string }) {
  return (
    <section className={styles.waiting} aria-labelledby="waiting-title">
      <span className={styles.waitingIcon} aria-hidden="true">
        <VideoIcon />
      </span>
      <h1 id="waiting-title" className={styles.waitingTitle}>
        {department} is being set up
      </h1>
      <p className={styles.waitingText}>
        Your manager is connecting cameras and choosing detection models. This page opens your dashboard by itself as soon as
        monitoring starts.
      </p>
    </section>
  )
}
