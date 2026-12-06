import { Link, useSearchParams } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { formatDayTime } from '../../../lib/format'
import type { RequestStatus } from '../api/types'
import { teamApi } from '../api/teamApi'
import { Person, Pill, SkeletonRows } from '../components/bits'
import { useResource } from '../useResource'
import styles from '../Team.module.css'

const STATUSES: RequestStatus[] = ['Pending', 'Approved', 'Rejected']

export function CameraRequestsTab() {
  const [params, setParams] = useSearchParams()
  const status = STATUSES.find(s => s.toLowerCase() === params.get('status')) ?? 'Pending'
  const requests = useResource(`camera-requests:${status}`, signal => teamApi.cameraRequests(status, signal), ['camera'])

  return (
    <>
      <div className={styles.filters} role="group" aria-label="Show requests">
        {STATUSES.map(s => (
          <button
            key={s}
            type="button"
            className={`${styles.filter} ${status === s ? styles.filterOn : ''}`}
            aria-pressed={status === s}
            onClick={() => setParams(s === 'Pending' ? {} : { status: s.toLowerCase() }, { replace: true })}
          >
            {s}
          </button>
        ))}
      </div>
      <section className={`${styles.card} ${styles.tableCard}`} aria-label={`${status} camera requests`}>
        {requests.status === 'error' && (
          <Alert actionLabel="Try again" onAction={requests.retry}>
            {requests.error}
          </Alert>
        )}
        {requests.status !== 'error' && (
          <table className={styles.table} aria-busy={requests.status === 'loading'}>
            <thead>
              <tr>
                <th scope="col">Type</th>
                <th scope="col">Camera</th>
                <th scope="col">Requested by</th>
                <th scope="col">{status === 'Pending' ? 'Date' : 'Decided'}</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {requests.status === 'loading' && <SkeletonRows columns={6} />}
              {requests.status === 'ready' && requests.data.length === 0 && (
                <tr>
                  <td colSpan={6} className={styles.empty}>
                    {status === 'Pending' ? 'No camera requests are waiting for you.' : `No ${status.toLowerCase()} camera requests yet.`}
                  </td>
                </tr>
              )}
              {requests.status === 'ready' &&
                requests.data.map(r => (
                  <tr key={r.id}>
                    <td>
                      <Pill value={r.type} />
                    </td>
                    <td>
                      <strong>{r.after.name}</strong>
                      <span className={styles.sub}>{r.after.location}</span>
                    </td>
                    <td>
                      <Person name={r.requestedBy} />
                    </td>
                    <td>{formatDayTime(r.reviewedAt ?? r.createdAt)}</td>
                    <td>
                      <Pill value={r.status} />
                    </td>
                    <td>
                      <Link to={`/team/camera-requests/${r.id}`} className={styles.rowLink} aria-label={`${r.status === 'Pending' ? 'Review' : 'View'} ${r.type.toLowerCase()} request for ${r.after.name}`}>
                        {r.status === 'Pending' ? 'Review' : 'View'}
                      </Link>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
        <p className={styles.footnote}>The counter on this tab and the Dashboard card count Pending requests only.</p>
      </section>
    </>
  )
}
