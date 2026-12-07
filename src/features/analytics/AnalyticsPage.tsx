import { useSearchParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { ActivityIcon, BellIcon, CheckIcon, RefreshIcon, TriangleAlertIcon } from '../../components/ui/icons'
import { getSession } from '../../lib/auth/session'
import { useDepartments } from '../auth/hooks/useDepartments'
import type { User } from '../auth/api/types'
import { useResource } from '../team/useResource'
import { eventNumber, getAnalytics, shortDate, type AnalyticsReport } from './analyticsApi'
import { TrendChart } from './TrendChart'
import styles from './Analytics.module.css'

const periods = [7, 30, 90] as const
const number = eventNumber.format
const categoryNames: Record<string, string> = { PPE: 'PPE', Fall: 'Fall', Fire: 'Fire', Smoke: 'Smoke', Other: 'Other' }
const categoryColors = ['#167c85', '#334f89', '#ce6b41', '#835f9e', '#6b849b']

function duration(seconds: number) {
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `${hours}h ${minutes % 60}m` : `${Math.floor(hours / 24)}d ${hours % 24}h`
}

function exportDays(report: AnalyticsReport) {
  const content = ['Date (UTC),Alerts,Incidents', ...report.eventsPerDay.map(row => `${row.date},${row.alerts},${row.incidents}`)].join('\r\n')
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const file = document.createElement('a')
  file.href = url
  file.download = `petrovision-events-${report.from.slice(0, 10)}.csv`
  file.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function AnalyticsPage() {
  const user = getSession()!.user
  if (user.role === 'Agent') return <Alert>Analytics is available to safety managers and facility owners.</Alert>
  return <ReportPage user={user} />
}

function ReportPage({ user }: { user: User }) {
  const [params, setParams] = useSearchParams()
  const days = periods.find(value => String(value) === params.get('days')) ?? 7
  const id = Number(params.get('departmentId'))
  const department = user.role === 'Owner' && Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : undefined
  const result = useResource(`analytics:${days}:${department ?? ''}`, signal => getAnalytics(days, department, signal),
    user.role === 'Owner' ? ['incident'] : ['alert', 'incident'])

  function change(key: 'days' | 'departmentId', value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  return <div className={styles.page}>
    <section className={styles.hero}>
      <div className={styles.heroContent}>
        <p className={styles.eyebrow}>{user.role === 'Owner' ? 'Facility safety' : user.departmentName ?? 'Department safety'}</p>
        <h1>Safety analytics</h1>
        <p>Track detection trends, incident workload and response times.</p>
      </div>
      <div className={styles.controls}>
        {user.role === 'Owner' && <DepartmentFilter value={department} change={value => change('departmentId', value)} />}
        <label>Period<select value={days} onChange={event => change('days', event.target.value)}>
          {periods.map(value => <option key={value} value={value}>Last {value} days</option>)}
        </select></label>
      </div>
    </section>
    {result.status === 'loading' && <p className={styles.blank} role="status">Loading analytics…</p>}
    {result.status === 'error' && <Alert actionLabel="Try again" onAction={result.retry}>{result.error}</Alert>}
    {result.status === 'ready' && <>
      <div className={styles.reportBar}>
        <span><strong>{shortDate(result.data.from)} – {shortDate(result.data.to)}</strong> · UTC reporting</span>
        <div className={styles.reportActions}>
          <Button variant="secondary" onClick={() => exportDays(result.data)}>Export daily CSV</Button>
          <Button variant="secondary" onClick={result.reload}><RefreshIcon /> Refresh</Button>
        </div>
      </div>
      {result.error && <Alert tone="warning" actionLabel="Retry" onAction={result.reload}>Could not refresh analytics. {result.error}</Alert>}
      <Metrics report={result.data} />
      <div className={styles.charts}>
        <TrendChart key={`${days}:${department ?? ''}`} days={result.data.eventsPerDay} />
        <Categories report={result.data} />
      </div>
      <CameraRanking report={result.data} />
    </>}
  </div>
}

function DepartmentFilter({ value, change }: { value?: number; change: (value: string) => void }) {
  const list = useDepartments()
  return <div>
    <label>Department<select value={value ?? ''} onChange={event => change(event.target.value)}>
      <option value="">All departments</option>
      {value && !list.departments.some(item => item.id === value) && <option value={value}>Department #{value}</option>}
      {list.departments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    {list.status === 'error' && <button type="button" className={styles.retry} onClick={list.retry}>Retry department list</button>}
  </div>
}

function Metrics({ report }: { report: AnalyticsReport }) {
  const change = report.warningsChangePercent
  const metrics = [
    { label: 'Alerts', value: number(report.warnings), icon: <BellIcon />, tone: styles.teal,
      note: change === null ? 'No alerts in the previous period' : `${change > 0 ? '+' : ''}${change}% vs previous period` },
    { label: 'Incidents', value: number(report.incidents), icon: <TriangleAlertIcon />, tone: styles.orange,
      note: `${number(report.openIncidents)} still open in this period` },
    { label: 'Dismissed alerts', value: number(report.falseAlarms), icon: <CheckIcon />, tone: styles.blue,
      note: `${report.falseAlarmRate}% of alerts` },
    { label: 'Avg. first response', value: report.avgAcknowledgeSeconds === null ? '—' : duration(report.avgAcknowledgeSeconds),
      icon: <ActivityIcon />, tone: styles.purple, note: report.responseSampleCount
        ? `From ${number(report.responseSampleCount)} handled events` : 'No recorded responses' },
  ]
  return <section className={styles.metrics} aria-label="Key safety indicators">
    {metrics.map(metric => <article className={styles.metric} key={metric.label}>
      <div className={styles.metricTop}><h2>{metric.label}</h2><span className={metric.tone}>{metric.icon}</span></div>
      <strong>{metric.value}</strong><p>{metric.note}</p>
    </article>)}
  </section>
}

function Categories({ report }: { report: AnalyticsReport }) {
  const total = report.warnings + report.incidents
  const categories = total > 0 ? report.categories.map((row, index, rows) => {
    const start = rows.slice(0, index).reduce((sum, previous) => sum + previous.count, 0)
    const end = start + row.count
    const color = categoryColors[index % categoryColors.length]!
    return { ...row, color, range: `${color} ${start * 100 / total}% ${end * 100 / total}%` }
  }) : []
  return <section className={styles.panel} aria-labelledby="types-heading">
    <header className={styles.panelHead}><div><h2 id="types-heading">Event breakdown</h2><p>Alerts and incidents by type</p></div></header>
    {total === 0 ? <p className={styles.blank}>No events in this period.</p> : <>
      <div className={styles.donut} style={{ backgroundImage: `conic-gradient(${categories.map(row => row.range).join(',')})` }}>
        <div><strong>{number(total)}</strong><span>Total events</span></div>
      </div>
      <ul className={styles.legend}>{categories.map(row => <li key={row.type}>
        <i style={{ backgroundColor: row.color }} /><span>{categoryNames[row.type] ?? row.type}</span>
        <strong>{number(row.count)}</strong><span>{row.percent}%</span>
      </li>)}</ul>
    </>}
  </section>
}

function CameraRanking({ report }: { report: AnalyticsReport }) {
  const max = report.topCameras[0]?.events ?? 1
  return <section className={styles.panel} aria-labelledby="camera-heading">
    <header className={styles.panelHead}><div><h2 id="camera-heading">Cameras by event volume</h2>
      <p>Top five cameras for the selected period</p></div></header>
    {report.topCameras.length === 0 ? <p className={styles.blank}>No camera events in this period.</p> :
      <div className={styles.tableWrap}><table className={styles.table}>
        <thead><tr><th scope="col">Camera</th><th scope="col">Alerts</th><th scope="col">Incidents</th><th scope="col">Total events</th></tr></thead>
        <tbody>{report.topCameras.map(row => <tr key={row.cameraId}>
          <th scope="row"><bdi>{row.camera}</bdi></th><td>{number(row.alerts)}</td><td>{number(row.incidents)}</td>
          <td><div className={styles.cameraVolume}><div aria-hidden="true"><i style={{ width: `${row.events * 100 / max}%` }} /></div><strong>{number(row.events)}</strong></div></td>
        </tr>)}</tbody>
      </table></div>}
  </section>
}
