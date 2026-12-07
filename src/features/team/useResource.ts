import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../lib/api/client'
import { acquireRealtimeConnection, getRealtimeStatus, subscribeToEvents, subscribeToStatus } from '../../lib/realtime/realtime'

// One request per screen, reloaded when the department's requests change (TeamRequestsChanged)
// instead of polling. A burst of events becomes one reload.

const RELOAD_DEBOUNCE_MS = 400

export type RequestKind = 'signup' | 'camera'
type NotesKind = 'announcement' | 'handover' | 'chat'
type ReloadKind = RequestKind | NotesKind | 'incident' | 'alert'

type State<T> = { key: string } & ({ status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; data: T; error?: string })

export type Resource<T> =
  | { status: 'loading' }
  | { status: 'error'; error: string; retry: () => void }
  /** error: a reload failed; the data shown is the last that loaded. */
  | { status: 'ready'; data: T; error?: string; reload: () => void; replace: (data: T) => void }

export const errorText = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback)

/**
 * key: what is asked (e.g. "agents:Expired"). When it changes the screen shows loading, never the
 * previous answer. reloadOn: request kinds whose changes make this data stale.
 */
export function useResource<T>(key: string, load: (signal: AbortSignal) => Promise<T>, reloadOn: readonly ReloadKind[] = []): Resource<T> {
  const [state, setState] = useState<State<T>>({ key, status: 'loading' })
  const [version, setVersion] = useState(0)
  const loadRef = useRef(load)
  const reloadOnRef = useRef(reloadOn)
  useEffect(() => {
    loadRef.current = load
    reloadOnRef.current = reloadOn
  })

  useEffect(() => {
    const controller = new AbortController()
    loadRef
      .current(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setState({ key, status: 'ready', data })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const message = errorText(error, 'Could not load this page.')
        setState(current =>
          current.key === key && current.status === 'ready' ? { ...current, error: message } : { key, status: 'error', error: message },
        )
      })
    return () => controller.abort()
  }, [key, version])

  useEffect(() => {
    if (reloadOnRef.current.length === 0) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const reload = () => {
      if (timer !== undefined) return
      timer = setTimeout(() => {
        timer = undefined
        setVersion(v => v + 1)
      }, RELOAD_DEBOUNCE_MS)
    }
    const release = acquireRealtimeConnection()
    const stopEvents = subscribeToEvents((event, payload) => {
      if ((event === 'IncidentCreated' || event === 'IncidentUpdated') && reloadOnRef.current.includes('incident')) reload()
      if ((event === 'AlertCreated' || event === 'AlertUpdated') && reloadOnRef.current.includes('alert')) reload()
      const kind = (payload as { kind?: RequestKind | NotesKind } | null)?.kind
      if (event === 'TeamRequestsChanged' && kind && reloadOnRef.current.includes(kind)) reload()
      if (event === 'NotesChanged' && kind && reloadOnRef.current.includes(kind)) reload()
    })
    const stopStatus = subscribeToStatus(status => {
      if (status === 'live') reload() // back after a drop: changes may have been missed
    })
    const offlinePoll = setInterval(() => {
      if (getRealtimeStatus() !== 'live' && document.visibilityState === 'visible') reload()
    }, 30_000)
    return () => {
      clearInterval(offlinePoll)
      clearTimeout(timer)
      stopEvents()
      stopStatus()
      release()
    }
  }, [])

  const reload = () => setVersion(v => v + 1)
  if (state.key !== key || state.status === 'loading') return { status: 'loading' }
  if (state.status === 'error') return { status: 'error', error: state.error, retry: reload }
  return {
    status: 'ready',
    data: state.data,
    error: state.error,
    reload,
    replace: data => setState({ key, status: 'ready', data }),
  }
}
