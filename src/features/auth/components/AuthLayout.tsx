import type { ReactNode } from 'react'
import logo from '../../../assets/brand/logo.png'
import styles from './AuthLayout.module.css'

interface AuthLayoutProps {
  title: string
  subtitle?: string
  /** Rendered between the header and the form, at full width (the sign-up stepper). */
  progress?: ReactNode
  children: ReactNode
}

export function AuthLayout({ title, subtitle, progress, children }: AuthLayoutProps) {
  return (
    <div className={styles.layout}>
      <div className={styles.hero} aria-hidden="true" />
      <main className={styles.panel}>
        <header className={styles.header}>
          <img className={styles.logo} src={logo} alt="PetroVision 360" width={56} height={43} />
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </header>
        <div className={styles.body}>
          {progress}
          <div className={styles.content}>{children}</div>
        </div>
      </main>
    </div>
  )
}
