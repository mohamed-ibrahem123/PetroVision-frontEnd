import { useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { pushToast } from '../../../components/ui/toast/toastStore'
import { ApiError } from '../../../lib/api/client'
import { getSession } from '../../../lib/auth/session'
import { formatDayTime } from '../../../lib/format'
import { ConnectionTest } from '../../configuration/components/ConnectionTest'
import { scheduleDashboardRefresh } from '../../dashboard/dashboardStore'
import type { CameraRequest, CameraValues } from '../api/types'
import { teamApi } from '../api/teamApi'
import { BackLink, Fact, Pill } from '../components/bits'
import { ReasonDialog } from '../components/ReasonDialog'
import { errorText, useResource } from '../useResource'
import styles from '../Team.module.css'

const LIST = '/team/camera-requests'

const TITLE: Record<CameraRequest['type'], string> = { Add: 'Add camera', Edit: 'Edit camera', Remove: 'Remove camera' }

const decisionError = (error: unknown, action: string) =>
  error instanceof ApiError && error.kind === 'conflict'
    ? error.message // already reviewed, the name is taken meanwhile, the camera was removed...
    : errorText(error, `Could not ${action} the request. Try again.`)

export function CameraRequestPage() {
  const id = Number(useParams().id)
  const request = useResource(`camera-request:${id}`, signal => teamApi.cameraRequest(id, signal), ['camera'])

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
      {request.status === 'ready' && <Review key={id} request={request.data} />}
    </div>
  )
}

const models = (values: CameraValues) =>
  values.models.length === 0 ? (
    <span className={styles.muted}>None</span>
  ) : (
    <span className={styles.models}>
      {values.models.map(m => (
        <Pill key={m} value="Model" label={m} />
      ))}
    </span>
  )

function Changes({ request }: { request: CameraRequest }) {
  const { before, after, type } = request
  const rows: { label: string; before?: ReactNode; after: ReactNode; changed: boolean }[] = [
    { label: 'Name', before: before?.name, after: after.name, changed: before?.name !== after.name },
    { label: 'Location', before: before?.location, after: after.location, changed: before?.location !== after.location },
    { label: 'Stream source', before: before?.streamUrl, after: after.streamUrl, changed: before?.streamUrl !== after.streamUrl },
    {
      label: 'Models',
      before: before && models(before),
      after: models(after),
      changed: before?.models.join() !== after.models.join(),
    },
  ]
  const compare = request.status === 'Pending' && type !== 'Remove'

  return (
    <table className={styles.changes}>
      <thead>
        <tr>
          <th scope="col">Field</th>
          {compare && <th scope="col">Before</th>}
          <th scope="col">{type === 'Remove' ? 'Camera' : compare ? 'After' : 'Requested'}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(row => (
          <tr key={row.label}>
            <th scope="row">{row.label}</th>
            {compare && <td>{row.before ?? '—'}</td>}
            <td className={compare && type === 'Edit' && row.changed ? styles.changed : undefined}>{row.after}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Review({ request }: { request: CameraRequest }) {
  const navigate = useNavigate()
  const pending = request.status === 'Pending'
  const [approving, setApproving] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [failure, setFailure] = useState<string>()

  const done = (title: string) => {
    scheduleDashboardRefresh(0)
    pushToast({ tone: 'success', title, message: `${TITLE[request.type]} · ${request.after.name}`, durationMs: 6_000 })
    navigate(LIST, { replace: true })
  }

  const approve = async () => {
    setFailure(undefined)
    setApproving(true)
    try {
      await teamApi.approveCameraRequest(request.id)
      done('Camera request approved')
    } catch (error) {
      setFailure(decisionError(error, 'approve'))
      setApproving(false)
    }
  }

  const effect =
    request.type === 'Add'
      ? `Approving adds ${request.after.name} to the cameras and starts monitoring.`
      : request.type === 'Edit'
        ? `Approving applies these changes to ${request.after.name}.`
        : `Approving removes ${request.after.name}. Its alerts, incidents and snapshots stay in the history.`

  return (
    <>
      <div className={styles.detailHeader}>
        <BackLink to={LIST} />
        <h1 className={styles.detailTitle}>
          Camera request: {TITLE[request.type]} · by {request.requestedBy}
        </h1>
        <div className={styles.detailMeta}>
          <Pill value={request.type} />
          <Pill value={request.status} />
        </div>
      </div>
      {failure && <Alert>{failure}</Alert>}
      <div className={styles.columns}>
        <div className={styles.stack}>
          <section className={styles.panel} aria-labelledby="what-changes">
            <div>
              <h2 id="what-changes" className={styles.panelTitle}>
                What changes
              </h2>
              <p className={styles.muted}>Request type: {request.type}</p>
            </div>
            <Changes request={request} />
            {request.reason && (
              <p>
                <strong>Why:</strong> {request.reason}
              </p>
            )}
          </section>
          {pending && request.type !== 'Remove' && (
            <section className={styles.panel} aria-labelledby="connection-test">
              <h2 id="connection-test" className={styles.panelTitle}>
                Connection test
              </h2>
              <ConnectionTest url={request.after.streamUrl} validate={async () => true} />
            </section>
          )}
        </div>
        <div className={styles.stack}>
          <section className={styles.panel} aria-labelledby="request-facts">
            <h2 id="request-facts" className={styles.panelTitle}>
              Request
            </h2>
            <dl className={styles.facts}>
              <Fact label="Requested by">{request.requestedBy}</Fact>
              <Fact label="Sent">{formatDayTime(request.createdAt)}</Fact>
              <Fact label="Department">{getSession()?.user.departmentName ?? '—'}</Fact>
              <Fact label="Status">
                <Pill value={request.status} />
              </Fact>
              {request.reviewedBy && <Fact label="Decided by">{request.reviewedBy}</Fact>}
              {request.reviewedAt && <Fact label="Decided">{formatDayTime(request.reviewedAt)}</Fact>}
              {request.reviewNote && <Fact label="Reason">{request.reviewNote}</Fact>}
            </dl>
          </section>
          {pending && (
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
                {effect} {request.requestedBy} sees the decision in My requests. Rejecting needs a reason.
              </p>
            </section>
          )}
        </div>
      </div>
      {rejecting && (
        <ReasonDialog
          title="Reject camera request"
          description={`${request.requestedBy} will see your reason in My requests.`}
          confirmLabel="Reject request"
          onCancel={() => setRejecting(false)}
          onConfirm={async reason => {
            await teamApi.rejectCameraRequest(request.id, reason)
            done('Camera request rejected')
          }}
          errorFor={error => decisionError(error, 'reject')}
        />
      )}
    </>
  )
}
