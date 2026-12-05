import { Link } from 'react-router'
import styles from '../Configuration.module.css'

/** For someone who reached a configuration screen without the permission it needs. */
export function AccessNotice({ need }: { need: string }) {
  return (
    <div className={styles.page}>
      <div className={styles.notice} role="status">
        <h1 className={styles.noticeTitle}>You can't change this</h1>
        <p>{need} Ask your department manager if you need it.</p>
        <Link to="/" className={styles.textLink}>
          Back to the dashboard
        </Link>
      </div>
    </div>
  )
}
