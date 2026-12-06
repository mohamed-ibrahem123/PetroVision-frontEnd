import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { ApiError } from '../../lib/api/client'
import { scheduleDashboardRefresh } from '../dashboard/dashboardStore'
import { errorText } from '../team/useResource'
import { alertsApi, dismissReasons, type AlertRecord, type DismissReason } from './alertsApi'
import styles from './Alerts.module.css'

export function AlertReview({ record, onSaved, reload }: {
  record: AlertRecord
  onSaved: (record: AlertRecord) => void
  reload: () => void
}) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState<'dismiss' | 'escalate' | null>(null)
  const [reason, setReason] = useState<DismissReason | ''>('')
  const [error, setError] = useState('')
  const canReview = record.incidentId == null && record.status !== 'Dismissed'

  function open(next: typeof dialog) {
    setError('')
    setReason('')
    setDialog(next)
  }

  async function save(action: 'acknowledge' | 'escalate' | { reason: DismissReason }) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (action === 'escalate') {
        const incident = await alertsApi.escalate(record.id)
        void navigate(`/incidents/${incident.id}`)
      } else {
        const updated = action === 'acknowledge'
          ? await alertsApi.acknowledge(record.id)
          : await alertsApi.dismiss(record.id, action.reason)
        onSaved(updated)
      }
      setDialog(null)
      scheduleDashboardRefresh(0)
    } catch (cause) {
      setError(errorText(cause, 'Could not update the alert.'))
      if (cause instanceof ApiError && cause.kind === 'conflict') {
        setDialog(null)
        reload()
        scheduleDashboardRefresh(0)
      }
    } finally {
      setBusy(false)
    }
  }

  return <section className={`${styles.card} ${styles.panel}`}>
    <h2>Review alert</h2>
    {error && (!dialog || !canReview) && <Alert>{error}</Alert>}
    {record.incidentId != null && <Link className={styles.back} to={`/incidents/${record.incidentId}`}>View incident #{record.incidentId}</Link>}
    {record.status === 'Dismissed' && record.incidentId == null && <p className={styles.muted}>This alert has been dismissed.</p>}
    {canReview && <div className={styles.actions}>
      {record.status === 'New' && <Button type="button" loading={busy && !dialog} onClick={() => void save('acknowledge')}>Acknowledge alert</Button>}
      <Button type="button" variant="secondary" disabled={busy} onClick={() => open('dismiss')}>Dismiss alert</Button>
      <Button type="button" variant="secondary" disabled={busy} onClick={() => open('escalate')}>Escalate to incident</Button>
    </div>}
    {dialog && canReview && <Dialog title={dialog === 'dismiss' ? 'Dismiss alert' : 'Escalate to incident'} busy={busy}
      onClose={() => open(null)} actions={<>
        <Button type="button" variant="secondary" onClick={() => open(null)} disabled={busy}>Cancel</Button>
        <Button type="button" variant={dialog === 'dismiss' ? 'danger' : 'primary'} loading={busy}
          disabled={dialog === 'dismiss' && !reason} onClick={() => {
            if (dialog === 'escalate') void save('escalate')
            else if (reason) void save({ reason })
          }}>
          {dialog === 'dismiss' ? 'Confirm dismissal' : 'Create incident'}
        </Button>
      </>}>
      {dialog === 'dismiss' ? <label className={styles.filter}>Dismissal reason
        <select required value={reason} onChange={event => setReason(event.target.value as DismissReason | '')}>
          <option value="">Select a reason</option>
          {Object.entries(dismissReasons).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label> : <p>This creates an active incident linked to alert #{record.id} and carries over its detection and evidence.</p>}
      {error && <Alert>{error}</Alert>}
    </Dialog>}
  </section>
}
