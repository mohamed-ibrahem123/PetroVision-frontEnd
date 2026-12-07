import { useState } from 'react'
import { Link } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { getSession } from '../../lib/auth/session'
import { formatDayTime } from '../../lib/format'
import { teamApi } from '../team/api/teamApi'
import { useResource } from '../team/useResource'
import styles from './Workspace.module.css'

async function pendingApprovals(signal: AbortSignal) {
  const [signups, cameras] = await Promise.all([teamApi.signups(signal), teamApi.cameraRequests('Pending', signal)])
  return [
    ...signups.map(row => ({ key: `signup-${row.userId}-${row.attempt}`, title: `Sign-up request from ${row.fullName}`,
      subtitle: [row.role, row.department].filter(Boolean).join(' · '), date: row.appliedAt, href: `/team/sign-ups/${row.userId}`, type: 'Sign-up' })),
    ...cameras.map(row => ({ key: `camera-${row.id}`, title: `Camera request from ${row.requestedBy}`,
      subtitle: `${row.type} · ${row.after.name}`, date: row.createdAt, href: `/team/camera-requests/${row.id}`, type: 'Camera' })),
  ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
}

export function Inbox() {
  const user = getSession()!.user
  if (user.role !== 'Manager') return <Alert>The approval inbox is available to department managers.</Alert>
  return <ApprovalInbox key={user.id} storageKey={`petrovision.approval-inbox.${user.id}.${user.departmentId}`} />
}

function ApprovalInbox({ storageKey }: { storageKey: string }) {
  const [read, setRead] = useState<string[]>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
      return Array.isArray(saved) ? saved.filter(item => typeof item === 'string') : []
    } catch { return [] }
  })
  const result = useResource('pending-approvals', pendingApprovals, ['signup', 'camera'])
  const items = result.status === 'ready' ? result.data : []

  function mark(keys: string[]) {
    const active = new Set(items.map(item => item.key))
    const next = [...new Set([...read, ...keys])].filter(key => active.has(key))
    setRead(next)
    try { localStorage.setItem(storageKey, JSON.stringify(next)) } catch { /* session state still works */ }
  }

  return <div className={styles.page}>
    <header><h1>Inbox</h1><p>Sign-up and camera requests awaiting review</p></header>
    {items.some(item => !read.includes(item.key)) && <div className={styles.tools}>
      <Button variant="secondary" onClick={() => mark(items.map(item => item.key))}>Mark all as read</Button>
    </div>}
    {result.status === 'loading' && <p role="status">Loading requests…</p>}
    {result.status === 'error' && <Alert actionLabel="Try again" onAction={result.retry}>{result.error}</Alert>}
    {result.status === 'ready' && <section className={styles.card} aria-label="Pending approvals">
      {result.error && <Alert tone="warning" actionLabel="Refresh" onAction={result.reload}>{result.error}</Alert>}
      {!items.length && <p className={styles.empty}>No requests are awaiting review.</p>}
      {items.map(item => {
        const unread = !read.includes(item.key)
        return <article key={item.key} className={`${styles.inboxRow} ${unread ? styles.unread : ''}`}>
          <div><Link to={item.href} onClick={() => mark([item.key])}>{item.title}</Link><small>{item.subtitle}</small></div>
          <div><span className={styles.badge}>{item.type}</span>{unread && <span className="visually-hidden"> Unread</span>}
            <small><time dateTime={item.date}>{formatDayTime(item.date)}</time></small></div>
        </article>
      })}
    </section>}
  </div>
}
