import type { ReactNode } from 'react'
import styles from '../Configuration.module.css'

interface SectionProps {
  id: string
  title: string
  description: ReactNode
  tone?: 'danger'
  children: ReactNode
}

/** A settings group: what it is on the left, its controls on the right (stacked on narrow screens). */
export function Section({ id, title, description, tone, children }: SectionProps) {
  return (
    <section className={`${styles.section} ${tone === 'danger' ? styles.sectionDanger : ''}`} aria-labelledby={`${id}-title`}>
      <div className={styles.sectionIntro}>
        <h2 id={`${id}-title`} className={styles.sectionTitle}>
          {title}
        </h2>
        <div className={styles.sectionText}>{description}</div>
      </div>
      <div className={styles.sectionBody}>{children}</div>
    </section>
  )
}
