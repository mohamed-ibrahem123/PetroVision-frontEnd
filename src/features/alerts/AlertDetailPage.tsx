import { Link, useLocation, useParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { ArrowLeftIcon } from '../../components/ui/icons'
import { formatDayTime } from '../../lib/format'
import { Evidence } from '../incidents/Evidence'
import { useResource } from '../team/useResource'
import { AlertBadge } from './AlertBadges'
import { AlertReview } from './AlertReview'
import { alertsApi, alertTitle, dismissReasons } from './alertsApi'
import styles from './Alerts.module.css'

export function AlertDetailPage() {
  const { id = '' } = useParams()
  const { search } = useLocation()
  const number = Number(id)
  return <div className={styles.page}>
    <Link className={styles.back} to={{ pathname: '/alerts', search }}><ArrowLeftIcon /> All alerts</Link>
    {/^[1-9]\d*$/.test(id) && number <= 2147483647
      ? <Record key={number} id={number} />
      : <Alert>Alert not found.</Alert>}
  </div>
}

function Record({ id }: { id: number }) {
  const result = useResource(String(id), signal => alertsApi.one(id, signal), ['alert'])
  if (result.status === 'loading') return <p role="status">Loading alert…</p>
  if (result.status === 'error') return <Alert actionLabel="Try again" onAction={result.retry}>{result.error}</Alert>
  const record = result.data
  const title = alertTitle(record.type)
  return <>
    <header className={styles.header}>
      <div><h1>{title} <span className={styles.recordId}>#{id}</span></h1>
        <p>{[record.cameraName, record.location].filter(Boolean).join(' · ')}</p>
      </div>
      <div className={styles.badges}><AlertBadge value={record.level} /><AlertBadge value={record.status} /></div>
    </header>
    {result.error && <Alert tone="warning" actionLabel="Retry refresh" onAction={result.reload}>Could not refresh. {result.error}</Alert>}
    <div className={styles.details}>
      <div className={styles.stack}>
        <section className={styles.card}>
          <header className={styles.cardHeader}><h2>Detection snapshot</h2><time dateTime={record.createdAt}>{formatDayTime(record.createdAt)}</time></header>
          <div className={styles.evidence}><Evidence url={record.evidenceUrl} alt={`Snapshot of ${title.toLowerCase()} from ${record.cameraName}`} /></div>
        </section>
        <section className={`${styles.card} ${styles.panel}`}>
          <h2>Detection details</h2>
          <p className={styles.reason}>{record.reason}</p>
          <dl className={styles.facts}>
            <div><dt>Camera</dt><dd>{record.cameraName}</dd></div>
            <div><dt>Location</dt><dd>{record.location || '—'}</dd></div>
            <div><dt>Model confidence</dt><dd>{Math.round(record.confidence * 100)}%</dd></div>
          </dl>
        </section>
      </div>
      <div className={styles.stack}>
        <AlertReview record={record} onSaved={updated => { result.replace(updated); result.reload() }} reload={result.reload} />
        <section className={`${styles.card} ${styles.panel}`}>
          <h2>Activity</h2>
          <ol className={styles.activity}>
            <li><strong>Alert detected</strong><time dateTime={record.createdAt}>{formatDayTime(record.createdAt)}</time></li>
            {record.handledAt && <li>
              <strong>{record.status === 'Dismissed' ? 'Dismissed' : 'Acknowledged'}{record.handledBy && ` by ${record.handledBy}`}</strong>
              <time dateTime={record.handledAt}>{formatDayTime(record.handledAt)}</time>
              {record.dismissReason && <span>{dismissReasons[record.dismissReason]}</span>}
            </li>}
            {record.incidentId != null && <li><strong>Escalated to incident #{record.incidentId}</strong></li>}
          </ol>
        </section>
      </div>
    </div>
  </>
}
