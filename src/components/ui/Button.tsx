import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styles from './Button.module.css'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger'
  block?: boolean
  loading?: boolean
  loadingText?: string
  children: ReactNode
}

export function Button({ variant = 'primary', block, loading, loadingText, children, disabled, className, ...rest }: ButtonProps) {
  return (
    <button
      className={[styles.button, styles[variant], block && styles.block, className].filter(Boolean).join(' ')}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <>
          <span className={styles.spinner} aria-hidden="true" />
          {loadingText ?? children}
        </>
      ) : (
        children
      )}
    </button>
  )
}
