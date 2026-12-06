import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowLeftIcon } from '../../../components/ui/icons'
import { initials } from '../text'
import styles from '../Team.module.css'

export function Person({ name, sub }: { name: string; sub?: ReactNode }) {
  return (
    <span className={styles.person}>
      <span className={styles.avatar} aria-hidden="true">
        {initials(name)}
      </span>
      <span>
        {name}
        {sub && <span className={styles.sub}>{sub}</span>}
      </span>
    </span>
  )
}

/** A status pill: the class is chosen by the value (pillActive, pillPending, pillAdd...). */
export function Pill({ value, label }: { value: string; label?: string }) {
  return <span className={`${styles.pill} ${styles[`pill${value}`] ?? ''}`}>{label ?? value}</span>
}

export function BackLink({ to }: { to: string }) {
  return (
    <Link to={to} className={styles.back}>
      <ArrowLeftIcon />
      Back
    </Link>
  )
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.fact}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/** Table rows while the first answer is on its way. */
export function SkeletonRows({ columns, rows = 3 }: { columns: number; rows?: number }) {
  return Array.from({ length: rows }, (_, row) => (
    <tr key={row} aria-hidden="true">
      {Array.from({ length: columns }, (__, column) => (
        <td key={column}>
          <div className={styles.skeleton} />
        </td>
      ))}
    </tr>
  ))
}

/** A long address may wrap before the @, never in the middle of a word. */
export function Email({ address }: { address: string }) {
  const at = address.indexOf('@')
  if (at < 1) return address
  return (
    <>
      {address.slice(0, at)}
      <wbr />
      {address.slice(at)}
    </>
  )
}
