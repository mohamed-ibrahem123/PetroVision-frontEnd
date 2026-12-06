import { Link, useSearchParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { getSession } from '../../lib/auth/session'
import { formatDayTime, plural } from '../../lib/format'
import { useDashboard } from '../dashboard/dashboardStore'
import { Pagination } from '../live/components/Pagination'
import { useResource } from '../team/useResource'
import { AlertBadge } from './AlertBadges'
import { alertsApi, alertLevels, alertStatuses, alertTitle, alertTypes } from './alertsApi'
import styles from './Alerts.module.css'

const periods = [
  { value: 'today', label: 'Today', days: 1 },
  { value: 'week', label: 'Last 7 days', days: 7 },
  { value: 'month', label: 'Last 30 days', days: 30 },
]

function positiveInteger(value: string | null) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 && number <= 2147483647 ? number : undefined
}

export function AlertsPage() {
  const [params, setParams] = useSearchParams()
  const { data } = useDashboard()
  const department = getSession()?.user.departmentName
  const page = positiveInteger(params.get('page')) ?? 1
  const camera = positiveInteger(params.get('cameraId'))
  const period = periods.find(value => value.value === params.get('date'))
  const type = alertTypes.find(value => value === params.get('type'))
  const status = alertStatuses.find(value => value === params.get('status'))
  const level = alertLevels.find(value => value === params.get('level'))
  const filtered = Boolean(period || type || camera || status || level)
  const query = new URLSearchParams({ page: String(page) })
  if (camera) query.set('cameraId', String(camera))
  if (type) query.set('type', type)
  if (status) query.set('status', status)
  if (level) query.set('level', level)
  if (period) {
    const today = new Date()
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - period.days + 1)
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
    query.set('from', start.toISOString())
    query.set('before', end.toISOString())
  }

  const result = useResource(query.toString(), signal => alertsApi.page(query, signal), ['alert'])
  const cameras = data?.cameras ?? []
  function change(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (key !== 'page') next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  return <div className={styles.page}>
    <header className={styles.header}>
      <div><h1>Alerts</h1><p>{department ? `${department} · ` : ''}Camera warnings and review history</p></div>
      {data && <Link className={styles.queue} to="/alerts?status=New"><strong>{data.activeAlerts}</strong> awaiting review</Link>}
    </header>
    <div className={styles.filters} aria-label="Alert filters" role="group">
      <Filter label="Date" value={period?.value ?? ''} onChange={value => change('date', value)} all="All dates" options={periods} />
      <Filter label="Type" value={type ?? ''} onChange={value => change('type', value)} all="All types" options={alertTypes.map(value => ({ value, label: alertTitle(value) }))} />
      <Filter label="Camera" value={camera ? String(camera) : ''} onChange={value => change('cameraId', value)} all="All cameras"
        options={[...cameras.map(item => ({ value: String(item.id), label: item.name })),
          ...(camera && !cameras.some(item => item.id === camera) ? [{ value: String(camera), label: `Camera #${camera}` }] : [])]} />
      <Filter label="Status" value={status ?? ''} onChange={value => change('status', value)} all="All statuses" options={alertStatuses.map(value => ({ value, label: value }))} />
      <Filter label="Level" value={level ?? ''} onChange={value => change('level', value)} all="All levels" options={alertLevels.map(value => ({ value, label: value }))} />
      {filtered && <button className={styles.textAction} type="button" onClick={() => setParams({})}>Clear filters</button>}
    </div>
    <section className={styles.card} aria-label="Alert history">
      {result.status === 'loading' && <p className={styles.empty} role="status">Loading alerts…</p>}
      {result.status === 'error' && <Alert actionLabel="Try again" onAction={result.retry}>{result.error}</Alert>}
      {result.status === 'ready' && <>
        {result.error && <Alert tone="warning" actionLabel="Retry refresh" onAction={result.reload}>Could not refresh. {result.error}</Alert>}
        {result.data.items.length ? <>
          <div className={styles.tableWrap}><table className={styles.table}>
            <caption className="visually-hidden">Alerts ordered by most recent detection</caption>
            <thead><tr>{['Alert', 'Detected', 'Level', 'Camera', 'Status', 'Handled by'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>{result.data.items.map(row => <tr key={row.id}>
              <th scope="row">
                <Link to={{ pathname: `/alerts/${row.id}`, search: params.toString() }}>
                  {alertTitle(row.type)} <span className={styles.recordId}>#{row.id}</span>
                </Link>
                <small>{row.reason}</small>
              </th>
              <td><time dateTime={row.createdAt}>{formatDayTime(row.createdAt)}</time></td>
              <td><AlertBadge value={row.level} /></td>
              <td>{row.cameraName}{row.location && <small>{row.location}</small>}</td>
              <td><AlertBadge value={row.status} /></td>
              <td>{row.handledBy ?? '—'}</td>
            </tr>)}</tbody>
          </table></div>
          <footer className={styles.footer}>{result.data.totalPages > 1
            ? <Pagination {...result.data} label="Alert pages" onPage={number => change('page', String(number))} />
            : plural(result.data.totalItems, 'alert')}</footer>
        </> : <div className={styles.empty}>
          <h2>{filtered ? 'No alerts match these filters' : 'No alerts recorded'}</h2>
        </div>}
      </>}
    </section>
  </div>
}

function Filter({ label, value, onChange, all, options }: {
  label: string
  value: string
  onChange: (value: string) => void
  all: string
  options: readonly { value: string; label: string }[]
}) {
  return <label className={styles.filter}>{label}
    <select value={value} onChange={event => onChange(event.target.value)}>
      <option value="">{all}</option>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </label>
}
