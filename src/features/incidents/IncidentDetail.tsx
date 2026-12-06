import { Link, useLocation, useParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { ArrowLeftIcon } from '../../components/ui/icons'
import { getSession } from '../../lib/auth/session'
import { formatDayTime } from '../../lib/format'
import { useResource } from '../team/useResource'
import { Evidence } from './Evidence'
import { IncidentActions } from './IncidentActions'
import { incidentApi } from './incidentApi'
import { StatusBadge } from './StatusBadge'
import styles from './Incidents.module.css'

export function IncidentDetail() {
  const { id = '' } = useParams()
  const { search } = useLocation()
  const number = Number(id)
  return <div className={styles.page}>
    <Link className={styles.back} to={{ pathname: '/incidents', search }}><ArrowLeftIcon /> Incidents</Link>
    {/^[1-9]\d*$/.test(id) && number <= 2147483647
      ? <Record key={number} id={number} />
      : <Alert>Incident not found.</Alert>}
  </div>
}

function Record({ id }: { id: number }) {
  const result = useResource(String(id), signal => incidentApi.one(id, signal), ['incident'])
  if (result.status === 'loading') return <p role="status">Loading incident…</p>
  if (result.status === 'error') return <Alert actionLabel="Try again" onAction={result.retry}>{result.error}</Alert>
  const incident = result.data
  return <>
    <header className={styles.header}>
      <div><h1>{incident.type === 'Other' ? 'Incident' : `${incident.type} incident`} <span className={styles.id}>#{id}</span></h1>
        <p>{incident.department} · {incident.cameraName} · {incident.location}</p></div>
      <StatusBadge status={incident.status} />
    </header>
    {result.error && <Alert tone="warning" actionLabel="Retry refresh" onAction={result.reload}>{result.error}</Alert>}
    <div className={styles.detailGrid}>
      <section className={styles.panel}>
        <h2>Incident details</h2>
        <dl className={styles.facts}>
          <div><dt>Reported</dt><dd><time dateTime={incident.createdAt}>{formatDayTime(incident.createdAt)}</time></dd></div>
          <div><dt>Handler</dt><dd>{incident.handler ?? 'Unassigned'}</dd></div>
          {incident.confidence > 0 && <div><dt>Model confidence</dt><dd>{Math.round(incident.confidence * 100)}%</dd></div>}
          {incident.sourceAlertId != null && <div><dt>Source alert</dt><dd>{getSession()?.user.role === 'Owner'
            ? `#${incident.sourceAlertId}`
            : <Link className={styles.link} to={`/alerts/${incident.sourceAlertId}`}>Alert #{incident.sourceAlertId}</Link>}</dd></div>}
          {incident.closedAt && <div><dt>Closed</dt><dd><time dateTime={incident.closedAt}>{formatDayTime(incident.closedAt)}</time></dd></div>}
        </dl>
        {incident.reportNote && <div className={styles.note}><h3>Report note</h3><p>{incident.reportNote}</p></div>}
        {incident.status === 'Closed' && incident.note && <div className={styles.note}><h3>Resolution note</h3><p>{incident.note}</p></div>}
      </section>
      <section className={styles.panel}><h2>Evidence</h2><div className={styles.evidence}><Evidence url={incident.evidenceUrl} /></div></section>
    </div>
    <IncidentActions incident={incident} user={getSession()!.user} reload={result.reload} onSaved={record => {
      result.replace(record)
      result.reload()
    }} />
  </>
}
