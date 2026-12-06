import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { getSession } from '../../lib/auth/session'
import { formatDayTime, plural } from '../../lib/format'
import { Pagination } from '../live/components/Pagination'
import { useResource } from '../team/useResource'
import { incidentApi, statuses, types } from './incidentApi'
import { StatusBadge } from './StatusBadge'
import { CreateIncident } from './CreateIncident'
import styles from './Incidents.module.css'

export function IncidentList() {
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const user = getSession()!.user
  const status = statuses.find(value => value === params.get('status'))
  const type = types.find(value => value === params.get('type'))
  const page = Number(params.get('page') ?? 1)
  const query = new URLSearchParams({ page: Number.isInteger(page) && page > 0 && page <= 2147483647 ? String(page) : '1' })
  if (status) query.set('status', status)
  if (type) query.set('type', type)
  const result = useResource(query.toString(), signal => incidentApi.page(query, signal), ['incident'])
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (key !== 'page') next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div><h1>Incidents</h1><p>{user.role === 'Owner' ? 'All departments' : user.departmentName} · Safety incident register</p></div>
        {user.role !== 'Owner' && <Button onClick={() => setCreating(true)}>Create incident</Button>}
      </header>
      {creating && user.role !== 'Owner' && <CreateIncident onCancel={() => setCreating(false)} />}
      <section className={styles.card} aria-label="Incident register">
        <div className={styles.toolbar}>
          <div className={styles.tabs} role="group" aria-label="Filter by status">
            {(['', ...statuses] as const).map(value => (
              <button type="button" key={value} aria-pressed={value === (status ?? '')} onClick={() => update('status', value)}>
                {value || 'All incidents'}
              </button>
            ))}
          </div>
          <label className={styles.filter}>Type
            <select value={type ?? ''} onChange={event => update('type', event.target.value)}>
              <option value="">All types</option>
              {types.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        {result.status === 'loading' && <p className={styles.empty} role="status">Loading incidents…</p>}
        {result.status === 'error' && <Alert actionLabel="Try again" onAction={result.retry}>{result.error}</Alert>}
        {result.status === 'ready' && <>
          {result.error && <Alert tone="warning" actionLabel="Retry refresh" onAction={result.reload}>{result.error}</Alert>}
          {result.data.items.length > 0 ? <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <caption className="visually-hidden">Safety incidents, newest first</caption>
                <thead><tr>{['Incident', 'Camera', 'Reported', 'Status', 'Handler'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
                <tbody>{result.data.items.map(row => (
                  <tr key={row.id}>
                    <th scope="row"><Link to={{ pathname: `/incidents/${row.id}`, search: params.toString() }}>
                      {row.type} <span className={styles.id}>#{row.id}</span>
                    </Link></th>
                    <td>{row.cameraName}<small>{[row.location, user.role === 'Owner' && row.department].filter(Boolean).join(' · ')}</small></td>
                    <td><time dateTime={row.createdAt}>{formatDayTime(row.createdAt)}</time></td>
                    <td><StatusBadge status={row.status} /></td>
                    <td>{row.handler ?? 'Unassigned'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <footer className={styles.footer}>
              {result.data.totalPages > 1
                ? <Pagination {...result.data} label="Incident pages" onPage={number => update('page', String(number))} />
                : plural(result.data.totalItems, 'incident')}
            </footer>
          </> : <div className={styles.empty}>
            <h2>{status || type ? 'No matching incidents' : 'No incidents recorded'}</h2>
            {(status || type) && <button type="button" className={styles.link} onClick={() => setParams({})}>Clear filters</button>}
          </div>}
        </>}
      </section>
    </div>
  )
}
