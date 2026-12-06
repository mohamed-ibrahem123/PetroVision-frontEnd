import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../lib/api/client'
import { acquireRealtimeConnection, subscribeToEvents, subscribeToStatus, type RealtimeEvent } from '../../lib/realtime/realtime'
import { liveApi } from './api/liveApi'
import type { CameraOverview, LivePage, LiveQuery } from './api/types'

// Data for the live monitoring screens, kept current by the SignalR events instead of polling.
// A burst of events (an alert storm) becomes one reload.

const RELOAD_DEBOUNCE_MS = 500

/** Everything that changes a tile: health, settings, alerts and incidents. */
const LIVE_EVENTS: readonly RealtimeEvent[] = ['CameraStatusChanged', 'CamerasChanged', 'AlertCreated', 'AlertUpdated', 'IncidentCreated', 'IncidentUpdated']

const cameraIdOf = (payload: unknown) => (payload as { cameraId?: number } | null)?.cameraId
const errorText = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback)

function useReloadOn(matches: (cameraId: number | undefined) => boolean) {
  const [version, setVersion] = useState(0)
  const matchesRef = useRef(matches)
  useEffect(() => {
    matchesRef.current = matches
  })

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const reload = () => {
      clearTimeout(timer)
      timer = setTimeout(() => setVersion(v => v + 1), RELOAD_DEBOUNCE_MS)
    }
    const release = acquireRealtimeConnection()
    const stopEvents = subscribeToEvents((event, payload) => {
      if (LIVE_EVENTS.includes(event) && matchesRef.current(cameraIdOf(payload))) reload()
    })
    const stopStatus = subscribeToStatus(status => {
      if (status === 'live') reload()     // back after a drop: changes may have been missed
    })
    return () => {
      clearTimeout(timer)
      stopEvents()
      stopStatus()
      release()
    }
  }, [])

  return [version, () => setVersion(v => v + 1)] as const
}

export type PageState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  /** for: the query this page answers. When it differs from the current one, the newer page is on its way
   *  and this one stays on screen meanwhile (no flicker). */
  | { status: 'ready'; data: LivePage; for: string; error?: string }

const keyOf = ({ page, pageSize, filter, search }: LiveQuery) => JSON.stringify([page, pageSize, filter, search.trim()])

/** One page of the grid for the query; reloads on camera, alert and incident events. */
export function useLivePage(query: LiveQuery) {
  const [state, setState] = useState<PageState>({ status: 'loading' })
  const [version, retry] = useReloadOn(() => true)
  const { page, pageSize, filter, search } = query
  const key = keyOf(query)

  useEffect(() => {
    const controller = new AbortController()
    const asked = { page, pageSize, filter, search }
    liveApi
      .page(asked, controller.signal)
      .then(data => setState({ status: 'ready', data, for: keyOf(asked) }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const message = errorText(error, 'Could not load the cameras.')
        setState(current => (current.status === 'ready' ? { ...current, for: keyOf(asked), error: message } : { status: 'error', error: message }))
      })
    return () => controller.abort()
  }, [page, pageSize, filter, search, version])

  return { state, retry, loading: state.status === 'ready' && state.for !== key }
}

export type OverviewState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'missing' }
  | { status: 'ready'; data: CameraOverview }

/** One camera and its latest events. Render under key={id}. */
export function useCameraOverview(id: number) {
  const [state, setState] = useState<OverviewState>({ status: 'loading' })
  const [version, reload] = useReloadOn(cameraId => cameraId === id)

  useEffect(() => {
    const controller = new AbortController()
    liveApi
      .overview(id, controller.signal)
      .then(data => setState({ status: 'ready', data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof ApiError && error.kind === 'notFound') setState({ status: 'missing' })
        else setState(current => (current.status === 'ready' ? current : { status: 'error', error: errorText(error, 'Could not load this camera.') }))
      })
    return () => controller.abort()
  }, [id, version])

  return { state, reload }
}
