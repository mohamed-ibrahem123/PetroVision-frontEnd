import { useState } from 'react'
import { eventNumber, shortDate, type DailyEvents } from './analyticsApi'
import styles from './Analytics.module.css'

type Series = 'all' | 'alerts' | 'incidents'
const options = [{ id: 'all', label: 'All events' }, { id: 'alerts', label: 'Alerts' }, { id: 'incidents', label: 'Incidents' }] as const
const number = eventNumber.format
const eventCount = (count: number, name: string) => `${number(count)} ${name}${count === 1 ? '' : 's'}`

export function TrendChart({ days }: { days: DailyEvents[] }) {
  const [series, setSeries] = useState<Series>('all')
  const [selected, setSelected] = useState<number>()
  const step = days.length > 31 ? 7 : 1
  const buckets = Array.from({ length: Math.ceil(days.length / step) }, (_, index) => {
    const rows = days.slice(index * step, (index + 1) * step)
    const label = rows.length > 1 ? `${shortDate(rows[0]!.date)} – ${shortDate(rows.at(-1)!.date)}` : shortDate(rows[0]!.date)
    return { date: rows[0]!.date, label, alerts: rows.reduce((sum, row) => sum + row.alerts, 0),
      incidents: rows.reduce((sum, row) => sum + row.incidents, 0) }
  })
  const volume = (row: DailyEvents) => (series === 'incidents' ? 0 : row.alerts) + (series === 'alerts' ? 0 : row.incidents)
  const peak = Math.max(0, ...buckets.map(volume))
  const increment = Math.max(1, Math.ceil(peak / 4))
  const scale = increment * 4
  const lastWithEvents = buckets.findLastIndex(row => volume(row) > 0)
  const activeIndex = selected ?? Math.max(0, lastWithEvents)
  const active = buckets[activeIndex]

  return <section className={styles.panel} aria-labelledby="trend-heading">
    <header className={styles.panelHead}>
      <div><h2 id="trend-heading">Events over time</h2><p>{step === 1 ? 'Daily' : '7-day groups'} · UTC</p></div>
      <div className={styles.segment} role="group" aria-label="Event series">
        {options.map(option => <button key={option.id} type="button" aria-pressed={series === option.id} onClick={() => {
          setSelected(undefined)
          setSeries(option.id)
        }}>{option.label}</button>)}
      </div>
    </header>
    {active && <div className={styles.plotReadout} aria-live="polite">
      <strong>{active.label}</strong>
      {series !== 'incidents' && <span><i className={styles.alertDot} /> {eventCount(active.alerts, 'alert')}</span>}
      {series !== 'alerts' && <span><i className={styles.incidentDot} /> {eventCount(active.incidents, 'incident')}</span>}
    </div>}
    <div className={styles.plot}>
      <div className={styles.axis} aria-hidden="true">
        {[4, 3, 2, 1, 0].map(index => <span key={index}>{number(index * increment)}</span>)}
      </div>
      <div className={styles.chartBody}>
        <div className={styles.bars} role="group" aria-label="Select an interval to inspect event counts">
          {buckets.map((row, index) => <button key={row.date} type="button"
            aria-label={`${row.label}, ${eventCount(row.alerts, 'alert')}, ${eventCount(row.incidents, 'incident')}`}
            aria-pressed={index === activeIndex} className={styles.barSlot} onClick={() => setSelected(index)}
            onKeyDown={event => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
              event.preventDefault()
              const sibling = event.key === 'ArrowLeft' ? event.currentTarget.previousElementSibling : event.currentTarget.nextElementSibling
              if (sibling instanceof HTMLButtonElement) {
                sibling.focus()
                sibling.click()
              }
            }}>
            {series !== 'alerts' && row.incidents > 0 && <span className={styles.incidentBar} style={{ height: `${row.incidents * 100 / scale}%` }} />}
            {series !== 'incidents' && row.alerts > 0 && <span className={styles.alertBar} style={{ height: `${row.alerts * 100 / scale}%` }} />}
            {volume(row) === 0 && <span className={styles.emptyBar} />}
          </button>)}
        </div>
        <div className={styles.dateAxis} aria-hidden="true">
          {[...new Set([0, Math.floor(buckets.length / 2), buckets.length - 1])].filter(index => buckets[index]).map(index =>
            <span key={index}>{shortDate(buckets[index]!.date)}</span>)}
        </div>
      </div>
    </div>
  </section>
}
