import { useId, useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { errorText } from '../team/useResource'
import { notesApi } from './notesApi'
import styles from './Workspace.module.css'

export function NoteComposer({ handover, close, saved }: { handover: boolean; close: () => void; saved: () => void }) {
  const formId = useId()
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [pinned, setPinned] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const valid = title.trim().length >= 3 && Boolean(message.trim())

  async function save() {
    if (!valid || busy) return
    setBusy(true)
    setError('')
    try {
      if (handover) await notesApi.postHandover(title.trim(), message.trim())
      else await notesApi.postAnnouncement(title.trim(), message.trim(), pinned)
      saved()
    } catch (cause) {
      setError(errorText(cause, 'Could not publish the note.'))
      setBusy(false)
    }
  }

  return <Dialog title={handover ? 'New handover note' : 'New announcement'} onClose={close} busy={busy} actions={<>
    <Button type="button" variant="secondary" disabled={busy} onClick={close}>Cancel</Button>
    <Button form={formId} type="submit" disabled={!valid} loading={busy}>Publish</Button>
  </>}>
    <form id={formId} className={styles.form} onSubmit={event => { event.preventDefault(); void save() }}>
      {error && <Alert>{error}</Alert>}
      <label>Title<input required minLength={3} maxLength={150} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>{handover ? 'Shift details' : 'Message'}<textarea required maxLength={2000} rows={5} value={message}
        onChange={event => setMessage(event.target.value)} /></label>
      {!handover && <label className={styles.check}><input type="checkbox" checked={pinned} onChange={event => setPinned(event.target.checked)} /> Pin to the top</label>}
    </form>
  </Dialog>
}
