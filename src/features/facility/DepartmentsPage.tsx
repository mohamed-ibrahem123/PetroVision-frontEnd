import { useState } from 'react'
import { Link } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { pushToast } from '../../components/ui/toast/toastStore'
import { useResource } from '../team/useResource'
import { FacilityDialog } from './FacilityDialog'
import { facilityApi, type FacilityDepartment } from './facilityApi'
import styles from './Facility.module.css'
import team from '../team/Team.module.css'

type Edit = { type: 'create' } | { type: 'rename' | 'delete'; department: FacilityDepartment }

export function DepartmentsPage() {
  const departments = useResource('facility-departments', facilityApi.departments)
  const [operation, setOperation] = useState<Edit>()

  return (
    <section className={styles.content} aria-labelledby="facility-departments-title">
      <header className={styles.heading}>
        <div>
          <h2 id="facility-departments-title">Departments</h2>
          <p className={styles.summary}>Manage the departments that own staff, cameras and safety records.</p>
        </div>
        <Button type="button" onClick={() => setOperation({ type: 'create' })} disabled={departments.status !== 'ready'}>Add department</Button>
      </header>

      {departments.status === 'loading' && <p role="status">Loading departments…</p>}
      {departments.status === 'error' && <Alert actionLabel="Try again" onAction={departments.retry}>{departments.error}</Alert>}
      {departments.status === 'ready' && (
        <>
          {departments.data.length === 0 && <p className={team.notice}>There are no departments yet. Add one to start assigning staff.</p>}
          <div className={styles.grid}>
            {departments.data.map(department => (
              <article key={department.id} className={styles.department}>
                <h3>{department.name}</h3>
                <dl className={styles.counts}>
                  <div><dt>Managers</dt><dd>{department.activeManagers}</dd></div>
                  <div><dt>Agents</dt><dd>{department.activeAgents}</dd></div>
                  <div><dt>Cameras</dt><dd>{department.cameras}</dd></div>
                </dl>
                <div className={styles.actions}>
                  <Link className={team.textLink} to={'/team/managers?department=' + department.id}>Managers</Link>
                  <button className={team.linkButton} type="button" aria-label={'Rename ' + department.name}
                    onClick={() => setOperation({ type: 'rename', department })}>Rename</button>
                  {department.canDelete && <button className={team.linkButton} type="button" aria-label={'Delete ' + department.name}
                    onClick={() => setOperation({ type: 'delete', department })}>Delete</button>}
                </div>
                {!department.canDelete && <p className={styles.summary}>Linked staff or records prevent deletion.</p>}
              </article>
            ))}
          </div>
          {operation && <DepartmentEditor operation={operation} onClose={() => setOperation(undefined)} onSaved={next => {
            const remaining = operation.type === 'create' ? departments.data : departments.data.filter(row => row.id !== operation.department.id)
            departments.replace(next ? [...remaining, next].sort((a, b) => a.name.localeCompare(b.name)) : remaining)
          }} />}
        </>
      )}
    </section>
  )
}

function DepartmentEditor({ operation, onClose, onSaved }: { operation: Edit; onClose: () => void; onSaved: (next?: FacilityDepartment) => void }) {
  const [name, setName] = useState(operation.type === 'create' ? '' : operation.department.name)
  if (operation.type === 'delete') {
    return (
      <FacilityDialog title="Delete department?" action="Delete department" danger onClose={onClose} onSubmit={async () => {
        await facilityApi.deleteDepartment(operation.department.id)
        onSaved()
        pushToast({ title: 'Department deleted', tone: 'success' })
      }}>
        {() => <p>Delete <strong>{operation.department.name}</strong> from the facility?</p>}
      </FacilityDialog>
    )
  }

  const edit = operation.type === 'rename'
  return (
    <FacilityDialog title={edit ? 'Rename department' : 'Add department'} action={edit ? 'Save name' : 'Create department'}
      disabled={name.trim().length < 2 || (edit && name.trim() === operation.department.name)} onClose={onClose} onSubmit={async () => {
        onSaved(await facilityApi.saveDepartment(name.trim(), edit ? operation.department.id : undefined))
        pushToast({ title: edit ? 'Department renamed' : 'Department created', tone: 'success' })
      }}>
      {busy => <TextField id="facility-department-name" label="Department name" maxLength={100} required disabled={busy}
        value={name} onChange={event => setName(event.target.value)} />}
    </FacilityDialog>
  )
}
