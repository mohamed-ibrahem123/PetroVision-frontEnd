import { Link } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { getSession } from '../../../lib/auth/session'
import { ROLE_TITLE } from '../../../app/shell/navigation'
import { DepartmentSettings } from './DepartmentSettings'
import { formatDayTime } from '../../../lib/format'
import { teamApi } from '../api/teamApi'
import { Person, SkeletonRows } from '../components/bits'
import { useResource } from '../useResource'
import styles from '../Team.module.css'


export function SignupRequestsTab() {
  const isOwner = getSession()?.user.role === 'Owner'
  const requests = useResource('signups', signal => teamApi.signups(signal), ['signup'])

  return (
    <>
      {isOwner && <DepartmentSettings />}
      <section className={`${styles.card} ${styles.tableCard}`} aria-label="Sign-up requests">
        {requests.status === 'error' && <Alert actionLabel="Try again" onAction={requests.retry}>{requests.error}</Alert>}
        {requests.status === 'ready' && requests.error && <Alert tone="warning">Showing the last list that loaded. {requests.error}</Alert>}
        {requests.status !== 'error' && (
          <table className={styles.table} aria-busy={requests.status === 'loading'}>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Employee ID</th>
                <th scope="col">Assignment</th>
                <th scope="col">Applied</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {requests.status === 'loading' && <SkeletonRows columns={5} />}
              {requests.status === 'ready' && requests.data.length === 0 && (
                <tr>
                  <td colSpan={5} className={styles.empty}>
                    No account requests are waiting for review.
                  </td>
                </tr>
              )}
              {requests.status === 'ready' &&
                requests.data.map(r => (
                  <tr key={r.userId}>
                    <td>
                      <Person name={r.fullName} sub={r.attempt > 1 ? `Request ${r.attempt} of ${r.maxAttempts}` : undefined} />
                    </td>
                    <td>{r.employeeCode}</td>
                    <td>
                      {r.role === 'Unassigned' ? 'Unassigned' : ROLE_TITLE[r.role]}
                      {r.department && ' · ' + r.department}
                    </td>
                    <td>{formatDayTime(r.appliedAt)}</td>
                    <td>
                      <Link to={`/team/sign-ups/${r.userId}`} className={styles.rowLink} aria-label={`Review ${r.fullName}`}>
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
        <p className={styles.footnote}>
          {isOwner ? 'Approve accounts directly or send Safety Agent requests to the appropriate department manager.'
            : 'These Safety Agent requests were assigned to your department for review.'}
        </p>
      </section>
    </>
  )
}
