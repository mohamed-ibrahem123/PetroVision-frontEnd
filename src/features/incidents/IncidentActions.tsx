import { useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { ApiError } from '../../lib/api/client'
import type { User } from '../auth/api/types'
import { scheduleDashboardRefresh } from '../dashboard/dashboardStore'
import { errorText, useResource } from '../team/useResource'
import { incidentApi, type Incident } from './incidentApi'
import styles from './Incidents.module.css'

interface Props {
  incident: Incident
  user: User
  onSaved: (record: Incident) => void
  reload: () => void
}

export function IncidentActions({ incident, user, onSaved, reload }: Props) {
  const [dialog, setDialog] = useState<'close' | 'reassign' | null>(null)
  const [note, setNote] = useState('')
  const [assignee, setAssignee] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (user.role === 'Owner') return null

  const open = (next: typeof dialog) => {
    setError('')
    setNote('')
    setAssignee('')
    setDialog(next)
  }
  const save = async (write: () => Promise<Incident>) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const updated = await write()
      setDialog(null)
      onSaved(updated)
      scheduleDashboardRefresh(0)
    } catch (cause) {
      setError(errorText(cause, 'Could not update the incident.'))
      if (cause instanceof ApiError && (cause.status === 409 || cause.status === 404)) {
        setDialog(null)
        reload()
      }
    } finally {
      setBusy(false)
    }
  }
  const closed = incident.status === 'Closed'
  const canReassign = user.role === 'Manager' || user.permissions.includes('ReassignIncidents')
  return <>
    {error && (!dialog || closed) && <Alert>{error}</Alert>}
    {!closed && <div className={styles.actions}>
      {incident.status === 'Active' && <Button loading={!dialog && busy} onClick={() => void save(() => incidentApi.acknowledge(incident.id))}>Acknowledge</Button>}
      {canReassign && <Button variant="secondary" disabled={busy} onClick={() => open('reassign')}>Reassign</Button>}
      <Button variant="secondary" disabled={busy} onClick={() => open('close')}>Close incident</Button>
    </div>}
    {dialog && !closed && <Dialog title={`${dialog === 'close' ? 'Close' : 'Reassign'} incident #${incident.id}`} busy={busy} onClose={() => open(null)} actions={<>
      <Button variant="secondary" disabled={busy} onClick={() => open(null)}>Cancel</Button>
      <Button loading={busy} disabled={dialog === 'close' ? !note.trim() : !assignee}
        onClick={() => void save(() => dialog === 'close' ? incidentApi.close(incident.id, note.trim()) : incidentApi.reassign(incident.id, Number(assignee)))}>
        {dialog === 'close' ? 'Confirm close' : 'Confirm assignment'}
      </Button>
    </>}>
      {dialog === 'close'
        ? <label className={styles.field}>Resolution note (required)
            <textarea maxLength={1000} required value={note} onChange={event => setNote(event.target.value)} />
          </label>
        : <AssigneeSelect current={incident.handlerId} value={assignee} onChange={setAssignee} />}
      {error && <Alert>{error}</Alert>}
    </Dialog>}
  </>
}

function AssigneeSelect({ current, value, onChange }: { current: number | null; value: string; onChange: (id: string) => void }) {
  const people = useResource('incident-assignees', incidentApi.assignees)
  if (people.status === 'loading') return <p role="status">Loading department members…</p>
  if (people.status === 'error') return <Alert actionLabel="Try again" onAction={people.retry}>{people.error}</Alert>
  const choices = people.data.filter(person => person.id !== current)
  if (!choices.length) return <p>No other active department members available.</p>
  return <label className={styles.field}>Assign to
    <select value={value} onChange={event => onChange(event.target.value)}>
      <option value="">Select a department member</option>
      {choices.map(person => <option key={person.id} value={person.id}>{person.fullName} · {person.role}</option>)}
    </select>
  </label>
}
