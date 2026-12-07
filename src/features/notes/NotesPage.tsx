import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { getSession } from '../../lib/auth/session'
import { formatDayTime } from '../../lib/format'
import { errorText, useResource } from '../team/useResource'
import { NoteComposer } from './NoteComposer'
import { notesApi } from './notesApi'
import styles from './Workspace.module.css'

export function NotesPage() {
  const user = getSession()!.user
  if (user.role === 'Owner') return <Alert>Notes are available to department managers and agents.</Alert>
  return <div className={styles.page}>
    <header><h1>Notes</h1><p>{user.departmentName} · Department communication and shift handover</p></header>
    <nav className={styles.tabs} aria-label="Notes sections">
      <NavLink to="/notes" end>Announcements</NavLink>
      <NavLink to="/notes/chat">Team Chat</NavLink>
      <NavLink to="/notes/handover">Handover</NavLink>
    </nav>
    <Outlet />
  </div>
}

export function NotesList({ handover = false }: { handover?: boolean }) {
  const user = getSession()!.user
  const canPublish = handover || user.role === 'Manager' || user.permissions.includes('PostAnnouncements')
  const [composing, setComposing] = useState(false)
  const [pending, setPending] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<{ id: number; title: string }>()
  const [error, setError] = useState('')
  const resource = useResource(handover ? 'handover' : 'announcement',
    async signal => handover ? notesApi.handovers(signal) : notesApi.announcements(signal),
    [handover ? 'handover' : 'announcement'])

  async function update(id: number, action: () => Promise<unknown>) {
    if (resource.status !== 'ready' || pending !== null) return
    setPending(id)
    setError('')
    try {
      await action()
      setDeleting(undefined)
      resource.reload()
    } catch (cause) {
      setError(errorText(cause, 'Could not update the note.'))
    } finally { setPending(null) }
  }

  return <>
    {canPublish && <div className={styles.tools}><Button onClick={() => setComposing(true)}>{handover ? 'New handover note' : 'New announcement'}</Button></div>}
    {composing && <NoteComposer handover={handover} close={() => setComposing(false)} saved={() => {
      setComposing(false)
      if (resource.status === 'ready') resource.reload()
      if (resource.status === 'error') resource.retry()
    }} />}
    {resource.status === 'loading' && <p role="status">Loading notes…</p>}
    {resource.status === 'error' && <Alert actionLabel="Try again" onAction={resource.retry}>{resource.error}</Alert>}
    {error && !deleting && <Alert>{error}</Alert>}
    {resource.status === 'ready' && <>
      {resource.error && <Alert tone="warning" actionLabel="Refresh" onAction={resource.reload}>{resource.error}</Alert>}
      <section className={styles.card} aria-label={handover ? 'Handover notes' : 'Announcements'}>
        {resource.data.length === 0 && <p className={styles.empty}>{handover ? 'No handover notes yet.' : 'No announcements yet.'}</p>}
        {resource.data.map(item => {
          const announcement = 'message' in item ? item : null
          const unread = 'readByMe' in item ? !item.readByMe : !item.seenByMe
          const canManage = announcement && canPublish && (user.role === 'Manager' || item.authorId === user.id)
          return <article className={styles.note} key={item.id}>
            <div className={styles.noteMain}>
              <div className={styles.noteTitle}><h2>{item.title}</h2>
                {announcement?.isPinned && <span className={styles.pinned}>Pinned</span>}
                {unread && <span className={styles.badge}>Unread</span>}
              </div>
              <p>{'message' in item ? item.message : item.details}</p>
              {'readBy' in item && item.readBy.length > 0 && <small>Read by {item.readBy.join(', ')}</small>}
            </div>
            <div className={styles.noteSide}>
              <small>{item.author} · <time dateTime={item.createdAt}>{formatDayTime(item.createdAt)}</time></small>
              {announcement && <small>Seen by {announcement.seenCount} of {announcement.teamSize}</small>}
              <div className={styles.rowActions}>
                {unread && <button type="button" disabled={pending !== null} onClick={() => void update(item.id,
                  () => handover ? notesApi.read(item.id) : notesApi.seen(item.id))}>{handover ? 'Mark as read' : 'Mark as seen'}</button>}
                {canManage && <>
                  <button type="button" disabled={pending !== null} onClick={() => void update(item.id,
                    () => notesApi.pin(item.id, !announcement.isPinned))}>{announcement.isPinned ? 'Unpin' : 'Pin'}</button>
                  <button type="button" disabled={pending !== null} onClick={() => { setError(''); setDeleting(item) }}>Delete</button>
                </>}
              </div>
            </div>
          </article>
        })}
      </section>
    </>}
    {deleting && <Dialog title="Delete announcement" busy={pending !== null} onClose={() => setDeleting(undefined)} actions={<>
      <Button variant="secondary" disabled={pending !== null} onClick={() => setDeleting(undefined)}>Cancel</Button>
      <Button variant="danger" loading={pending !== null} onClick={() => void update(deleting.id, () => notesApi.remove(deleting.id))}>Delete announcement</Button>
    </>}>
      <p>Remove “{deleting.title}” from the department’s announcements?</p>
      {error && <Alert>{error}</Alert>}
    </Dialog>}
  </>
}
