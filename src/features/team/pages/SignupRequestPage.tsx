import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { SelectField } from '../../../components/ui/SelectField'
import { getSession } from '../../../lib/auth/session'
import { useDepartments } from '../../auth/hooks/useDepartments'
import { ROLE_TITLE } from '../../../app/shell/navigation'
import { Button } from '../../../components/ui/Button'
import { pushToast } from '../../../components/ui/toast/toastStore'
import { ApiError } from '../../../lib/api/client'
import { formatDayTime } from '../../../lib/format'
import { scheduleDashboardRefresh } from '../../dashboard/dashboardStore'
import type { AssignableRole, Permission, SignupRequest } from '../api/types'
import { teamApi } from '../api/teamApi'
import { BackLink, Email, Fact, Pill } from '../components/bits'
import { PermissionToggles } from '../components/PermissionToggles'
import { ReasonDialog } from '../components/ReasonDialog'
import { normalize, SENIOR_TEMPLATE } from '../permissions'
import { errorText, useResource } from '../useResource'
import styles from '../Team.module.css'

const LIST = '/team/sign-ups'

/** A request decided by someone else meanwhile is gone from the reviewable list (404). */
const decisionError = (error: unknown, action: string) =>
  error instanceof ApiError && error.kind === 'notFound'
    ? 'This request was already decided (or withdrawn). Go back to see the current list.'
    : errorText(error, `Could not ${action} the request. Try again.`)

export function SignupRequestPage() {
  const userId = Number(useParams().userId)
  const request = useResource(`signup:${userId}`, signal => teamApi.signup(userId, signal))

  return (
    <div className={styles.page}>
      {request.status === 'loading' && (
        <div className={styles.detailHeader}>
          <BackLink to={LIST} />
          <p className={styles.muted} role="status">
            Loading the request…
          </p>
        </div>
      )}
      {request.status === 'error' && (
        <>
          <div className={styles.detailHeader}>
            <BackLink to={LIST} />
          </div>
          <Alert actionLabel="Try again" onAction={request.retry}>
            {request.error}
          </Alert>
        </>
      )}
      {request.status === 'ready' && <Review key={userId} request={request.data} />}
    </div>
  )
}

function Review({ request }: { request: SignupRequest }) {
  const navigate = useNavigate()
  const isOwner = getSession()?.user.role === 'Owner'
  const [role, setRole] = useState<AssignableRole | ''>(request.role === 'Unassigned' ? '' : request.role)
  const [departmentId, setDepartmentId] = useState(request.departmentId?.toString() ?? '')
  const isAgent = isOwner ? role === 'Agent' : true
  const ready = !isOwner || (!!role && !!departmentId)
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [saving, setSaving] = useState<'approve' | 'route'>()
  const busy = saving !== undefined
  const [rejecting, setRejecting] = useState(false)
  const [failure, setFailure] = useState<string>()

  const done = (title: string) => {
    scheduleDashboardRefresh(0)
    pushToast({ tone: 'success', title, message: request.fullName, durationMs: 6_000 })
    navigate(LIST, { replace: true })
  }

  const decide = async (action: 'approve' | 'route') => {
    if (!ready || busy) return
    setFailure(undefined)
    setSaving(action)
    try {
      if (action === 'route') {
        await teamApi.routeSignup(request.userId, Number(departmentId))
        done('Sent to department manager')
      } else {
        await teamApi.approveSignup(request.userId, {
          permissions: isAgent ? permissions : [],
          ...(isOwner && role ? { role, departmentId: Number(departmentId) } : {}),
        })
        done('Request approved')
      }
    } catch (error) {
      setFailure(decisionError(error, action === 'route' ? 'route' : 'approve'))
      setSaving(undefined)
    }
  }

  return (
    <>
      <div className={styles.detailHeader}>
        <BackLink to={LIST} />
        <h1 className={styles.detailTitle}>Request: {request.fullName}</h1>
        <div className={styles.detailMeta}>
          {request.attempt > 1 && <span className={styles.muted}>Request {request.attempt} of {request.maxAttempts}</span>}
          <Pill value="Pending" />
        </div>
      </div>
      {failure && <Alert>{failure}</Alert>}
      <div className={styles.columns}>
        <section className={styles.panel} aria-labelledby="applicant">
          <h2 id="applicant" className={styles.panelTitle}>
            Applicant
          </h2>
          <dl className={styles.facts}>
            <Fact label="Full name">{request.fullName}</Fact>
            <Fact label="Employee ID">{request.employeeCode}</Fact>
            <Fact label="Email">
              <Email address={request.email} />
            </Fact>
            <Fact label="Assignment">{request.role === 'Unassigned' ? 'Unassigned' : ROLE_TITLE[request.role]}</Fact>
            <Fact label="Department">{request.department ?? '—'}</Fact>
            <Fact label="Applied">{formatDayTime(request.appliedAt)}</Fact>
          </dl>
        </section>
        <div className={styles.stack}>
          {isOwner && <OwnerAssignment role={role} departmentId={departmentId} onRole={setRole} onDepartment={setDepartmentId} busy={busy} />}
          {isAgent && (
            <section className={styles.panel} aria-labelledby="new-permissions">
              <div className={styles.panelHeader}>
                <h2 id="new-permissions" className={styles.panelTitle}>
                  Permissions
                </h2>
                <button type="button" className={styles.linkButton} onClick={() => setPermissions(normalize(SENIOR_TEMPLATE))} disabled={busy}>
                  Apply Senior template
                </button>
              </div>
              <PermissionToggles value={permissions} onChange={setPermissions} disabled={busy} single />
              <p className={styles.note}>{isOwner ? 'These permissions apply to direct approval. A department manager sets permissions on routed requests.' : 'All off by default. You can change them later in Permissions.'}</p>
            </section>
          )}
          <section className={styles.panel} aria-label="Decision">
            <div className={styles.decision}>
              <Button type="button" variant="secondary" onClick={() => setRejecting(true)} disabled={busy}>
                Reject
              </Button>
              {isOwner && isAgent && (
                <Button type="button" variant="secondary" disabled={!ready || busy} loading={saving === 'route'}
                  onClick={() => void decide('route')}>Send to manager</Button>
              )}
              <Button type="button" disabled={!ready || busy} onClick={() => void decide('approve')} loading={saving === 'approve'} loadingText="Approving…">
                Approve
              </Button>
            </div>
            <p className={styles.note}>
              {isOwner ? 'Approval activates the account. Sending it to a manager keeps it pending.' : 'Approval activates the account and emails the employee.'}
            </p>
          </section>
        </div>
      </div>
      {rejecting && (
        <ReasonDialog
          title="Reject request"
          description={
            request.attempt < request.maxAttempts
              ? `${request.fullName} will get an email with your reason. They can send a new request (${request.maxAttempts - request.attempt} left).`
              : `${request.fullName} will get an email with your reason. This was their last request, so they cannot send another.`
          }
          confirmLabel="Reject request"
          onCancel={() => setRejecting(false)}
          onConfirm={async reason => {
            await teamApi.rejectSignup(request.userId, reason)
            done('Request rejected')
          }}
          errorFor={error => decisionError(error, 'reject')}
        />
      )}
    </>
  )
}

interface AssignmentProps {
  role: AssignableRole | ''
  departmentId: string
  busy: boolean
  onRole: (role: AssignableRole | '') => void
  onDepartment: (id: string) => void
}

function OwnerAssignment({ role, departmentId, busy, onRole, onDepartment }: AssignmentProps) {
  const list = useDepartments()
  return (
    <section className={styles.panel} aria-labelledby="assignment-heading">
      <h2 id="assignment-heading" className={styles.panelTitle}>Access assignment</h2>
      <div className={styles.assignmentFields}>
        <SelectField id="request-role" label="Role" placeholder="Choose a role" disabled={busy} required value={role}
          options={[{ value: 'Agent', label: ROLE_TITLE.Agent }, { value: 'Manager', label: ROLE_TITLE.Manager }]}
          onChange={event => onRole(event.target.value === 'Manager' ? 'Manager' : 'Agent')} />
        <SelectField id="request-department" label="Department" placeholder={list.status === 'loading' ? 'Loading departments…' : 'Choose a department'}
          disabled={busy || list.status !== 'ready'} required value={departmentId}
          options={list.departments.map(department => ({ value: String(department.id), label: department.name }))}
          onChange={event => onDepartment(event.target.value)} />
      </div>
      {list.status === 'error' && <Alert actionLabel="Try again" onAction={list.retry}>{list.message}</Alert>}
      {list.status === 'ready' && list.departments.length === 0 && <p className={styles.note}><Link to="/team/departments">Add a department</Link> before approving this request.</p>}
    </section>
  )
}
