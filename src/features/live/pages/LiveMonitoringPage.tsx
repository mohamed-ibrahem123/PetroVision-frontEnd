import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { getSession } from '../../../lib/auth/session'
import { plural } from '../../../lib/format'
import { useMediaToken } from '../../../lib/media/mediaToken'
import { canManageCameras } from '../../configuration/access'
import type { LiveFilter, LivePage } from '../api/types'
import { CameraTile } from '../components/CameraTile'
import { Pagination } from '../components/Pagination'
import { useLivePage } from '../useLive'
import styles from '../Live.module.css'

/** 3 × 3 on a desktop: enough to watch, few enough pictures to keep the API and the browser light. */
export const PAGE_SIZE = 9
const SEARCH_DELAY_MS = 300

const FILTERS: { value: LiveFilter; label: string; count: (c: LivePage['counts']) => number }[] = [
  { value: 'All', label: 'All', count: c => c.all },
  { value: 'Warning', label: 'Warning', count: c => c.warning },
  { value: 'Incident', label: 'Incidents', count: c => c.incident },
  { value: 'Offline', label: 'Offline', count: c => c.offline },
]

const EMPTY_FILTER: Record<LiveFilter, string> = {
  All: '',
  Warning: 'No camera has unhandled alerts.',
  Incident: 'No camera has an open incident.',
  Offline: 'Every camera is online.',
}

const isFilter = (value: string | null): value is LiveFilter => FILTERS.some(f => f.value === value)

export function LiveMonitoringPage() {
  const user = getSession()?.user
  const token = useMediaToken()
  // Page, filter and search live in the address: shareable, and Back returns to the same view.
  const [params, setParams] = useSearchParams()
  const filterParam = params.get('filter')
  const filter: LiveFilter = isFilter(filterParam) ? filterParam : 'All'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const search = params.get('q') ?? ''
  const [typed, setTyped] = useState(search)

  const { state, retry, loading } = useLivePage({ page, pageSize: PAGE_SIZE, filter, search })

  const update = (next: { page?: number; filter?: LiveFilter; q?: string }, replace = false) => {
    const merged = new URLSearchParams(params)
    if (next.filter !== undefined) {
      if (next.filter === 'All') merged.delete('filter')
      else merged.set('filter', next.filter)
    }
    if (next.q !== undefined) {
      if (next.q.trim()) merged.set('q', next.q.trim())
      else merged.delete('q')
    }
    // A new filter or search starts again at page 1.
    if (next.page && next.page > 1) merged.set('page', String(next.page))
    else merged.delete('page')
    setParams(merged, { replace })
  }

  // Searching waits until typing pauses, so each key press is not a request.
  useEffect(() => {
    if (typed.trim() === search) return
    const timer = setTimeout(() => update({ q: typed }, true), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  })

  const data = state.status === 'ready' ? state.data : undefined
  // The server may have moved us to the last page (cameras removed): keep the address honest.
  const shownPage = data?.page ?? page
  const from = `?${params}`

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Live monitoring</h1>
          <p className={styles.subtitle}>
            {user?.departmentName ?? 'Your department'}
            {data && ` · ${data.counts.all} camera${data.counts.all === 1 ? '' : 's'} · ${data.counts.all - data.counts.offline} online`}
          </p>
        </div>
      </header>

      <div className={styles.toolbar}>
        <div className={styles.filters} role="group" aria-label="Show">
          {FILTERS.map(f => (
            <button
              key={f.value}
              type="button"
              className={`${styles.filter} ${filter === f.value ? styles.filterOn : ''}`}
              aria-pressed={filter === f.value}
              aria-label={data ? `${f.label}, ${plural(f.count(data.counts), 'camera')}` : f.label}
              onClick={() => update({ filter: f.value })}
            >
              {f.label}
              {data && <span className={styles.filterCount}>{f.count(data.counts)}</span>}
            </button>
          ))}
        </div>
        <div className={styles.search}>
          <label htmlFor="live-search" className={styles.visuallyHidden}>
            Find a camera
          </label>
          <input
            id="live-search"
            type="search"
            className={styles.searchInput}
            placeholder="Find by name or location"
            value={typed}
            onChange={event => setTyped(event.target.value)}
          />
        </div>
      </div>

      {state.status === 'error' && (
        <Alert actionLabel="Try again" onAction={retry}>
          {state.error}
        </Alert>
      )}
      {state.status === 'ready' && state.error && (
        <Alert tone="warning" actionLabel="Try again" onAction={retry}>
          {state.error} What you see may be out of date.
        </Alert>
      )}

      {state.status === 'loading' && (
        <ul className={styles.grid} aria-label="Loading cameras" aria-busy="true">
          {Array.from({ length: PAGE_SIZE }, (_, i) => (
            <li key={i} className={styles.skeleton} />
          ))}
        </ul>
      )}

      {data && data.items.length === 0 && (
        <section className={styles.empty}>
          {data.counts.all === 0 && !search ? (
            <>
              <h2 className={styles.emptyTitle}>No cameras yet</h2>
              <p>Cameras added in Configuration show up here with their live picture.</p>
              {canManageCameras(user) && (
                <Link className={styles.emptyLink} to="/configuration/cameras/new">
                  Add a camera
                </Link>
              )}
            </>
          ) : search ? (
            <p>No camera matches “{search}”{filter !== 'All' ? ` in ${FILTERS.find(f => f.value === filter)!.label}` : ''}.</p>
          ) : (
            <p>{EMPTY_FILTER[filter]}</p>
          )}
        </section>
      )}

      {data && data.items.length > 0 && (
        <>
          <ul className={styles.grid} aria-label="Cameras" aria-busy={loading}>
            {data.items.map(camera => (
              <CameraTile key={camera.id} camera={camera} token={token} from={from} />
            ))}
          </ul>
          <Pagination
            page={shownPage}
            totalPages={data.totalPages}
            totalItems={data.totalItems}
            pageSize={data.pageSize}
            onPage={p => {
              update({ page: p })
              window.scrollTo?.({ top: 0 })
            }}
          />
        </>
      )}
    </div>
  )
}
