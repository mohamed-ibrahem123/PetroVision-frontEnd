import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { SelectField } from '../../components/ui/SelectField'
import { TextField } from '../../components/ui/TextField'
import { pushToast } from '../../components/ui/toast/toastStore'
import { formatDayTime } from '../../lib/format'
import { LIMITS, email, employeeCode, fullName } from '../auth/schemas/rules'
import { Pill } from '../team/components/bits'
import { useResource } from '../team/useResource'
import { FacilityDialog } from './FacilityDialog'
import { facilityApi, type FacilityDepartment, type FacilityManager, type ManagerDetails } from './facilityApi'
import styles from './Facility.module.css'
import team from '../team/Team.module.css'

type Operation = { type: 'create' } | { type: 'edit' | 'access'; manager: FacilityManager }
type Status = 'all' | 'Active' | 'Expired'

export function ManagersPage() {
  const resource = useResource('facility-managers', async signal => {
    const [managers, departments] = await Promise.all([facilityApi.managers(signal), facilityApi.departments(signal)])
    return { managers, departments }
  })
  const [params, setParams] = useSearchParams()
  const [status, setStatus] = useState<Status>('all')
  const [operation, setOperation] = useState<Operation>()
  const ready = resource.status === 'ready' ? resource.data : undefined
  const filteredDepartment = ready?.departments.find(row => String(row.id) === params.get('department'))
  const visible = (ready?.managers ?? []).filter(row =>
    (status === 'all' || row.status === status) && (!filteredDepartment || row.departmentId === filteredDepartment.id),
  )

  return (
    <section className={styles.content} aria-labelledby="facility-managers-title">
      <header className={styles.heading}>
        <div>
          <h2 id="facility-managers-title">Managers</h2>
          <p className={styles.summary}>Assign managers to departments and control their access.</p>
        </div>
        <Button type="button" disabled={!ready?.departments.length} onClick={() => setOperation({ type: 'create' })}>Add manager</Button>
      </header>
      {resource.status === 'loading' && <p role="status">Loading managers…</p>}
      {resource.status === 'error' && <Alert actionLabel="Try again" onAction={resource.retry}>{resource.error}</Alert>}
      {resource.status === 'ready' && (
        <>
          {resource.data.departments.length === 0 && <Alert tone="info"><Link to="/team/departments">Add a department</Link> to start assigning managers.</Alert>}
          <div className={styles.filters}>
            <SelectField id="manager-filter-department" label="Department" placeholder="Choose a department"
              value={filteredDepartment ? String(filteredDepartment.id) : 'all'}
              options={[{ value: 'all', label: 'All departments' }, ...resource.data.departments.map(row => ({ value: String(row.id), label: row.name }))]}
              onChange={event => setParams(event.target.value === 'all' ? {} : { department: event.target.value })} />
            <SelectField id="manager-filter-status" label="Access" placeholder="Choose access" value={status}
              options={[{ value: 'all', label: 'All accounts' }, { value: 'Active', label: 'Active' }, { value: 'Expired', label: 'Deactivated' }]}
              onChange={event => setStatus(event.target.value as Status)} />
          </div>
          <div className={team.card + ' ' + team.tableCard}>
            <table className={team.table}>
              <thead>
                <tr><th scope="col">Manager</th><th scope="col">Department</th><th scope="col">Access</th><th scope="col">Last active</th><th scope="col">Actions</th></tr>
              </thead>
              <tbody>
                {visible.map(manager => (
                  <tr key={manager.id}>
                    <td><div className={styles.managerIdentity}><strong>{manager.fullName}</strong><span className={team.muted}>{manager.employeeCode} · {manager.email}</span></div></td>
                    <td>{manager.department ?? 'Unassigned'}</td>
                    <td>
                      {manager.status === 'Active' ? <Pill value="Active" /> : <span className={team.pill + ' ' + team.pillExpired}>Deactivated</span>}
                      {manager.status === 'Active' && manager.needsPasswordSetup && <span className={styles.setup}>Password setup pending</span>}
                    </td>
                    <td>{manager.lastActiveAt ? formatDayTime(manager.lastActiveAt) : '—'}</td>
                    <td><div className={styles.rowActions}>
                      <button className={team.linkButton} type="button" aria-label={'Edit ' + manager.fullName}
                        onClick={() => setOperation({ type: 'edit', manager })}>Edit</button>
                      <button className={team.linkButton} type="button" onClick={() => setOperation({ type: 'access', manager })}>
                        {manager.status === 'Active' ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </div></td>
                  </tr>
                ))}
                {visible.length === 0 && <tr><td colSpan={5} className={team.empty}>No managers match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
          {operation && <ManagerEditor operation={operation} departments={resource.data.departments} initialDepartment={filteredDepartment?.id}
            onClose={() => setOperation(undefined)} onSaved={manager => resource.replace({
              ...resource.data,
              managers: [...resource.data.managers.filter(row => row.id !== manager.id), manager]
                .sort((a, b) => a.fullName.localeCompare(b.fullName)),
            })} />}
        </>
      )}
    </section>
  )
}

interface ManagerEditorProps {
  operation: Operation
  departments: FacilityDepartment[]
  initialDepartment?: number
  onClose: () => void
  onSaved: (saved: FacilityManager) => void
}

function ManagerEditor({ operation, departments, initialDepartment, onClose, onSaved }: ManagerEditorProps) {
  const existing = operation.type === 'create' ? undefined : operation.manager
  const [draft, setDraft] = useState<ManagerDetails>(() => existing ? {
    fullName: existing.fullName, employeeCode: existing.employeeCode, email: existing.email, departmentId: existing.departmentId,
  } : { fullName: '', employeeCode: '', email: '', departmentId: initialDepartment ?? null })
  const [showErrors, setShowErrors] = useState(false)
  const errors = {
    fullName: fullName.safeParse(draft.fullName).error?.issues[0]?.message,
    employeeCode: employeeCode.safeParse(draft.employeeCode).error?.issues[0]?.message,
    email: email.safeParse(draft.email).error?.issues[0]?.message,
  }

  if (operation.type === 'access') {
    const { manager } = operation
    const deactivate = manager.status === 'Active'
    return (
      <FacilityDialog title={deactivate ? 'Deactivate manager?' : 'Reactivate manager?'}
        action={deactivate ? 'Deactivate manager' : 'Reactivate manager'} danger={deactivate}
        disabled={!deactivate && !manager.departmentId} onClose={onClose} onSubmit={async () => {
          if (deactivate) {
            await facilityApi.deactivateManager(manager.id)
            onSaved({ ...manager, status: 'Expired', lastActiveAt: null })
          } else {
            onSaved(await facilityApi.reactivateManager(manager.id))
          }
          pushToast({ title: deactivate ? 'Manager deactivated' : 'Manager reactivated', tone: 'success' })
        }}>
        {() => <p>{deactivate
          ? manager.fullName + ' will be signed out and lose access. Their activity history is kept.'
          : manager.departmentId
            ? 'Restore access for ' + manager.fullName + ' in ' + manager.department + '?'
            : 'Assign this manager to a department before restoring access.'}</p>}
      </FacilityDialog>
    )
  }

  const moved = !!existing && existing.departmentId !== draft.departmentId
  const change = <K extends keyof ManagerDetails>(key: K, value: ManagerDetails[K]) => setDraft(current => ({ ...current, [key]: value }))
  return (
    <FacilityDialog title={existing ? 'Edit manager' : 'Add manager'} action={existing ? 'Save manager' : 'Create manager'}
      disabled={!draft.departmentId} onClose={onClose} onSubmit={async () => {
        setShowErrors(true)
        if (Object.values(errors).some(Boolean) || !draft.departmentId) return false
        const input = {
          ...draft,
          fullName: draft.fullName.trim(),
          employeeCode: draft.employeeCode.trim(),
          email: draft.email.trim().toLowerCase(),
        }
        onSaved(await facilityApi.saveManager(input, existing?.id))
        pushToast(existing ? { title: 'Manager updated', tone: 'success' } : {
          title: 'Manager added', message: 'They can set their password from Forgot password with their work email.', tone: 'success',
        })
      }}>
      {busy => <>
        <TextField id="facility-manager-name" label="Full name" required disabled={busy} maxLength={LIMITS.fullNameMax} value={draft.fullName}
          onChange={event => change('fullName', event.target.value)} error={showErrors ? errors.fullName : undefined} />
        <TextField id="facility-manager-code" label="Employee ID" required disabled={busy} maxLength={LIMITS.employeeCodeMax} value={draft.employeeCode}
          onChange={event => change('employeeCode', event.target.value)} error={showErrors ? errors.employeeCode : undefined} />
        <TextField id="facility-manager-email" label="Work email" type="email" required disabled={busy} maxLength={LIMITS.emailMax} value={draft.email}
          onChange={event => change('email', event.target.value)} error={showErrors ? errors.email : undefined} />
        <SelectField id="facility-manager-department" label="Department" placeholder="Select a department" required disabled={busy}
          value={draft.departmentId ?? ''} options={departments.map(row => ({ value: String(row.id), label: row.name }))}
          onChange={event => change('departmentId', Number(event.target.value))} />
        {!existing && <p>The manager sets their password using Forgot password and their work email.</p>}
        {moved && <Alert tone="warning">Moving this manager ends their current sessions. Their next sign-in uses the new department.</Alert>}
      </>}
    </FacilityDialog>
  )
}
