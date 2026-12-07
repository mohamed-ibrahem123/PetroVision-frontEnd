import { Link, useSearchParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { authorizedRequest } from '../../lib/api/authorized'
import { getSession } from '../../lib/auth/session'
import { formatDayTime } from '../../lib/format'
import type { User } from '../auth/api/types'
import type { ActivityEntry } from '../team/api/types'
import { useResource } from '../team/useResource'
import styles from './Workspace.module.css'

const PAGE_SIZE = 25
const actions: Record<string, string> = {
  AlertAcknowledged: 'Acknowledged alert', AlertDismissed: 'Dismissed alert', AlertEscalated: 'Escalated alert',
  IncidentCreated: 'Created incident', IncidentAcknowledged: 'Acknowledged incident',
  IncidentClosed: 'Closed incident', IncidentReassigned: 'Reassigned incident',
  CameraCreated: 'Added camera', CameraUpdated: 'Updated camera', CameraModelsUpdated: 'Updated camera models',
  CameraMuted: 'Paused PPE alerts', CameraUnmuted: 'Resumed PPE alerts', CameraDeleted: 'Removed camera',
  CameraRequestSubmitted: 'Submitted camera request', CameraRequestApproved: 'Approved camera request',
  CameraRequestRejected: 'Rejected camera request', SignupApproved: 'Approved sign-up', SignupRejected: 'Rejected sign-up',
  AgentCreated: 'Created agent', PermissionsUpdated: 'Updated permissions', ServiceEnded: 'Ended service',
  AccountReactivated: 'Reactivated account', ProfileUpdated: 'Updated profile', PasswordChanged: 'Changed password',
  PasswordReset: 'Reset password', AnnouncementPosted: 'Published announcement', AnnouncementDeleted: 'Deleted announcement',
  HandoverCreated: 'Wrote handover note',
}

interface LogEntry extends ActivityEntry { department: string | null }

const getActors = (signal: AbortSignal) => authorizedRequest<{ id: number; name: string }[]>('/api/Activity/team/actors', { signal })

function itemPath(row: LogEntry, user: User) {
  if (!row.entityId) return null
  if (row.entityType === 'Incident') return `/incidents/${row.entityId}`
  if (row.entityType === 'Alert' && user.role !== 'Owner') return `/alerts/${row.entityId}`
  if (row.entityType === 'CameraRequest' && user.role === 'Manager') return `/team/camera-requests/${row.entityId}`
  if (row.entityType === 'HandoverNote' && user.role !== 'Owner') return '/notes/handover'
  return null
}

export function TeamLogs({ personal = false }: { personal?: boolean }) {
  const user = getSession()!.user
  const allowed = user.role !== 'Agent' || user.permissions.includes('ViewTeamLogs')
  if (!personal && !allowed) return <Alert>Team Logs requires the View Team Logs permission.</Alert>
  return <Logs personal={personal} user={user} />
}

function Logs({ personal, user }: { personal: boolean; user: User }) {
  const [params, setParams] = useSearchParams()
  const action = params.get('action') ?? ''
  const actor = params.get('userId') ?? ''
  const range = params.get('range') ?? ''
  const requestedPage = Number(params.get('page'))
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 100000 ? requestedPage : 1
  const query = new URLSearchParams({ page: String(page), take: String(PAGE_SIZE) })
  if (Object.hasOwn(actions, action)) query.set('action', action)
  if (!personal && /^[1-9]\d{0,9}$/.test(actor) && Number(actor) <= 2147483647) query.set('userId', actor)
  if (range === 'today' || range === 'week' || range === 'month') {
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - (range === 'week' ? 6 : range === 'month' ? 29 : 0))
    query.set('from', date.toISOString())
  }

  const path = `/api/Activity/${personal ? 'mine' : 'team'}?${query}`
  const result = useResource(path, signal => authorizedRequest<LogEntry[]>(path, { signal }))

  function filter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (key !== 'page') next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  return <div className={styles.page}>
    <header><h1>{personal ? 'My Activity' : 'Team Logs'}</h1>
      <p>{user.departmentName ?? (personal ? 'Your account' : 'All departments')} · {personal ? 'Your recorded actions' : 'Recorded actions across the team'}</p>
    </header>
    <div className={styles.filters}>
      <label>Date<select value={range} onChange={event => filter('range', event.target.value)}>
        <option value="">All dates</option><option value="today">Today</option>
        <option value="week">Last 7 days</option><option value="month">Last 30 days</option>
      </select></label>
      {!personal && <ActorFilter value={actor} onChange={value => filter('userId', value)} />}
      <label>Action<select value={action} onChange={event => filter('action', event.target.value)}>
        <option value="">All actions</option>
        {Object.entries(actions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
    </div>
    {result.status === 'loading' && <p role="status">Loading activity…</p>}
    {result.status === 'error' && <Alert actionLabel="Try again" onAction={result.retry}>{result.error}</Alert>}
    {result.status === 'ready' && <section className={styles.card} aria-label="Activity results">
      {result.error && <Alert tone="warning">{result.error}</Alert>}
      {result.data.length ? <div className={styles.tableWrap}><table className={styles.table}>
        <caption className="visually-hidden">Activity, newest first</caption>
        <thead><tr><th scope="col">Time</th>{!personal && <th scope="col">Team member</th>}<th scope="col">Action</th><th scope="col">Item</th></tr></thead>
        <tbody>{result.data.map(row => {
          const to = itemPath(row, user)
          return <tr key={row.id}><td><time dateTime={row.time}>{formatDayTime(row.time)}</time></td>
            {!personal && <td>{row.user}{user.role === 'Owner' && row.department && <small>{row.department}</small>}</td>}
            <td>{actions[row.action] ?? row.action}{row.details && <small>{row.details}</small>}</td>
            <td>{to ? <Link to={to}>{row.item}</Link> : row.item}</td>
          </tr>
        })}</tbody>
      </table></div> : <p className={styles.empty}>No activity matches these filters.</p>}
      <div className={styles.paging}>
        <Button variant="secondary" onClick={result.reload}>Refresh</Button>
        {(page > 1 || result.data.length === PAGE_SIZE) && <nav className={styles.rowActions} aria-label="Activity pages">
          <button type="button" disabled={page < 2} onClick={() => filter('page', String(page - 1))}>Previous</button>
          <span>Page {page}</span>
          <button type="button" disabled={result.data.length < PAGE_SIZE} onClick={() => filter('page', String(page + 1))}>Next</button>
        </nav>}
      </div>
    </section>}
  </div>
}

function ActorFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const result = useResource('activity-actors', getActors)
  return <div className={styles.form}>
    <label>Team member<select value={value} onChange={event => onChange(event.target.value)}>
      <option value="">All team members</option>
      {value && (result.status !== 'ready' || !result.data.some(actor => String(actor.id) === value)) &&
        <option value={value}>Member #{value}</option>}
      {result.status === 'ready' && result.data.map(actor => <option key={actor.id} value={actor.id}>{actor.name}</option>)}
    </select></label>
    {result.status === 'error' && <Alert actionLabel="Retry team members" onAction={result.retry}>{result.error}</Alert>}
  </div>
}
