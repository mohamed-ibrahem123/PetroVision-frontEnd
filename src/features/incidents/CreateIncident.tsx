import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import type { IncidentType } from '../dashboard/api/types'
import { loadDashboard, scheduleDashboardRefresh, useDashboard } from '../dashboard/dashboardStore'
import { errorText } from '../team/useResource'
import { incidentApi, types } from './incidentApi'
import styles from './Incidents.module.css'

export function CreateIncident({ onCancel }: { onCancel: () => void }) {
  const navigate = useNavigate()
  const dashboard = useDashboard()
  const cameras = dashboard.data?.cameras ?? []
  const [camera, setCamera] = useState('')
  const [type, setType] = useState<IncidentType | ''>('')
  const [note, setNote] = useState('')
  const [failure, setFailure] = useState('')
  const [saving, setSaving] = useState(false)
  const valid = type && cameras.some(item => item.id === Number(camera))

  async function create() {
    if (!valid || !type || saving) return
    setSaving(true)
    setFailure('')
    try {
      const incident = await incidentApi.create(Number(camera), type, note.trim() || null)
      scheduleDashboardRefresh(0)
      void navigate(`/incidents/${incident.id}`)
    } catch (error) {
      setFailure(errorText(error, 'Could not create the incident.'))
      setSaving(false)
    }
  }

  return <Dialog title="Create incident" onClose={onCancel} busy={saving} actions={<>
    <Button variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
    <Button type="submit" form="create-incident" loading={saving} disabled={!valid}>Create incident</Button>
  </>}>
    <form id="create-incident" onSubmit={event => { event.preventDefault(); void create() }}>
      {dashboard.error && <Alert actionLabel="Retry cameras" onAction={() => void loadDashboard()}>{dashboard.error}</Alert>}
      {!dashboard.data && !dashboard.error && <p role="status">Loading cameras…</p>}
      {dashboard.data && cameras.length === 0 && <p>No cameras are configured for this department.</p>}
      <label className={styles.field}>Camera
        <select required value={camera} onChange={event => setCamera(event.target.value)}>
          <option value="">Select a camera</option>
          {cameras.map(item => <option key={item.id} value={item.id}>{item.name} · {item.location}</option>)}
        </select>
      </label>
      <label className={styles.field}>Incident type
        <select required value={type} onChange={event => setType(types.find(value => value === event.target.value) ?? '')}>
          <option value="">Select a type</option>{types.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
      <label className={styles.field}>Report note (optional)
        <textarea value={note} maxLength={1000} onChange={event => setNote(event.target.value)} />
      </label>
      {failure && <Alert>{failure}</Alert>}
    </form>
  </Dialog>
}
