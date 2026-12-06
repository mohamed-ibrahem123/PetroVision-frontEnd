import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { pushToast } from '../../../components/ui/toast/toastStore'
import { ApiError } from '../../../lib/api/client'
import { formatDayTime } from '../../../lib/format'
import { scheduleDashboardRefresh } from '../../dashboard/dashboardStore'
import type { Permission, SignupRequest } from '../api/types'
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
  const isAgent = request.role === 'Agent'
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [approving, setApproving] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [failure, setFailure] = useState<string>()

  const done = (title: string) => {
    scheduleDashboardRefresh(0)
    pushToast({ tone: 'success', title, message: request.fullName, durationMs: 6_000 })
    navigate(LIST, { replace: true })
  }

  const approve = async () => {
    setFailure(undefined)
    setApproving(true)
    try {
      await teamApi.approveSignup(request.userId, isAgent ? permissions : [])
      done('Request approved')
    } catch (error) {
      setFailure(decisionError(error, 'approve'))
      setApproving(false)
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
            <Fact label="Role">{request.role}</Fact>
            <Fact label="Department">{request.department ?? '—'}</Fact>
            <Fact label="Applied">{formatDayTime(request.appliedAt)}</Fact>
          </dl>
        </section>
        <div className={styles.stack}>
          {isAgent && (
            <section className={styles.panel} aria-labelledby="new-permissions">
              <div className={styles.panelHeader}>
                <h2 id="new-permissions" className={styles.panelTitle}>
                  Permissions
                </h2>
                <button type="button" className={styles.linkButton} onClick={() => setPermissions(normalize(SENIOR_TEMPLATE))} disabled={approving}>
                  Apply Senior template
                </button>
              </div>
              <PermissionToggles value={permissions} onChange={setPermissions} disabled={approving} single />
              <p className={styles.note}>All off by default. You can change them later in Permissions.</p>
            </section>
          )}
          <section className={styles.panel} aria-label="Decision">
            <div className={styles.decision}>
              <Button type="button" variant="secondary" onClick={() => setRejecting(true)} disabled={approving}>
                Reject
              </Button>
              <Button type="button" onClick={() => void approve()} loading={approving} loadingText="Approving…">
                Approve
              </Button>
            </div>
            <p className={styles.note}>
              Approving activates the account and emails the person. Rejecting needs a reason, which is emailed to them.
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
