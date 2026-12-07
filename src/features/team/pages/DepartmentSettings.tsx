import { useState, type SubmitEvent } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { TextField } from '../../../components/ui/TextField'
import { pushToast } from '../../../components/ui/toast/toastStore'
import { authorizedRequest } from '../../../lib/api/authorized'
import type { Department } from '../../auth/api/types'
import { errorText, useResource } from '../useResource'
import styles from '../Team.module.css'

export function DepartmentSettings() {
  const [open, setOpen] = useState(false)
  return (
    <details className={styles.panel} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className={styles.panelTitle}>Facility departments</summary>
      {open && <Departments />}
    </details>
  )
}

function Departments() {
  const departments = useResource('owner-departments', signal => authorizedRequest<Department[]>('/api/Departments', { signal }))
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function create(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (name.trim().length < 2 || busy || departments.status !== 'ready') return
    setBusy(true)
    setError(undefined)
    try {
      const added = await authorizedRequest<Department>('/api/Departments', { method: 'POST', body: { name: name.trim() } })
      departments.replace([...departments.data, added].sort((a, b) => a.name.localeCompare(b.name)))
      setName('')
      pushToast({ title: 'Department created', tone: 'success' })
    } catch (failure) {
      setError(errorText(failure, 'Could not create the department.'))
    } finally {
      setBusy(false)
    }
  }

  if (departments.status === 'loading') return <p role="status" className={styles.muted}>Loading departments…</p>
  if (departments.status === 'error') return <Alert actionLabel="Try again" onAction={departments.retry}>{departments.error}</Alert>

  return (
    <>
      {departments.data.length ? (
        <ul className={styles.departmentList}>{departments.data.map(department => <li key={department.id}>{department.name}</li>)}</ul>
      ) : <p className={styles.note}>Add the first department to assign access.</p>}
      <form className={styles.departmentForm} onSubmit={create}>
        <TextField id="new-department" label="Department name" placeholder="e.g. Process Safety" maxLength={100}
          value={name} onChange={event => setName(event.target.value)} error={error} disabled={busy} required />
        <Button type="submit" variant="secondary" loading={busy} disabled={name.trim().length < 2}>Add department</Button>
      </form>
    </>
  )
}
