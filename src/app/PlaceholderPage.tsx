import { Link } from 'react-router'
import styles from './PlaceholderPage.module.css'

/** Screens from the design that are not built yet: the navigation already points at them. */
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{title}</h1>
      <div className={styles.card}>
        <p>This screen is being built. Its data is already available from the API.</p>
        <Link to="/">Back to the dashboard</Link>
      </div>
    </div>
  )
}
