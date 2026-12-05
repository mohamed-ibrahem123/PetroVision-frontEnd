import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../lib/api/client'
import { acquireRealtimeConnection, subscribeToEvents, subscribeToStatus } from '../../lib/realtime/realtime'
import { camerasApi } from './api/camerasApi'
import type { Camera } from './api/types'

// Loading + live updates for the configuration screens. Another manager, the AI engine (health) and the
// mute watchdog all change cameras: CamerasChanged / CameraStatusChanged say which one.

const RELOAD_DEBOUNCE_MS = 300

const isCameraEvent = (event: string) => event === 'CamerasChanged' || event === 'CameraStatusChanged'
const cameraIdOf = (payload: unknown) => (payload as { cameraId?: number } | null)?.cameraId
const errorText = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback)

/**
 * Bumps a counter (a reload) shortly after a matching camera event, and when the live connection
 * comes back (events may have been missed while it was down).
 */
function useReloadOnCameraEvents(matches: (cameraId: number | undefined) => boolean) {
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
      if (isCameraEvent(event) && matchesRef.current(cameraIdOf(payload))) reload()
    })
    const stopStatus = subscribeToStatus(status => {
      if (status === 'live') reload()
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

export type ListState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  /** error: the last reload failed; the list shown may be out of date. */
  | { status: 'ready'; cameras: Camera[]; error?: string }

/** The department's cameras, reloaded when any of them changes. */
export function useCameraList() {
  const [state, setState] = useState<ListState>({ status: 'loading' })
  const [version, reload] = useReloadOnCameraEvents(() => true)

  useEffect(() => {
    const controller = new AbortController()
    camerasApi
      .list(controller.signal)
      .then(cameras => setState({ status: 'ready', cameras }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const message = errorText(error, 'Could not load the cameras.')
        setState(current => (current.status === 'ready' ? { ...current, error: message } : { status: 'error', error: message }))
      })
    return () => controller.abort()
  }, [version])

  return { state, reload }
}

export type CameraState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  /** Removed (by anyone) or never in this department. */
  | { status: 'missing' }
  | { status: 'ready'; camera: Camera }

/** The settings a person edits; health and mute state change on their own and never clash with an edit. */
const settingsOf = (camera: Camera) =>
  JSON.stringify([camera.name, camera.location, camera.streamUrl, camera.liveStreamUrl, camera.models])

/**
 * One camera. Render it under key={id}: the state belongs to that camera.
 * `changedElsewhere` turns true when someone else saved different settings for it while it is open.
 */
export function useCamera(id: number) {
  const [state, setState] = useState<CameraState>({ status: 'loading' })
  const [changedElsewhere, setChangedElsewhere] = useState(false)
  const shown = useRef<Camera | null>(null)
  // Our own save also sends CamerasChanged: while one is in flight, a reload is not "someone else".
  const ownWrites = useRef(0)
  const [version, retry] = useReloadOnCameraEvents(cameraId => cameraId === id)

  useEffect(() => {
    const controller = new AbortController()
    camerasApi
      .get(id, controller.signal)
      .then(camera => {
        if (ownWrites.current === 0 && shown.current && settingsOf(shown.current) !== settingsOf(camera)) setChangedElsewhere(true)
        shown.current = camera
        setState({ status: 'ready', camera })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof ApiError && error.kind === 'notFound') {
          shown.current = null
          setState({ status: 'missing' })
        } else if (!shown.current) {
          setState({ status: 'error', error: errorText(error, 'Could not load this camera.') })
        }
        // otherwise keep showing the camera; the next event or retry loads it again
      })
    return () => controller.abort()
  }, [id, version])

  return {
    state,
    retry,
    /** Runs one of our own changes; the API's answer becomes what is shown. */
    write: async (change: () => Promise<Camera>) => {
      ownWrites.current++
      try {
        const camera = await change()
        shown.current = camera
        setState({ status: 'ready', camera })
        return camera
      } finally {
        ownWrites.current--
      }
    },
    removed: () => {
      shown.current = null
      setState({ status: 'missing' })
    },
    changedElsewhere,
    acknowledgeChange: () => setChangedElsewhere(false),
  }
}
