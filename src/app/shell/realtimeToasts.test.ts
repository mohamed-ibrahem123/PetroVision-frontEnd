import { describe, expect, it, vi } from 'vitest'
import type { DashboardCamera } from '../../features/dashboard/api/types'
import type { RealtimeEvent } from '../../lib/realtime/realtime'
import { toToast, type ToastContext } from './realtimeToasts'

const camera = (overrides: Partial<DashboardCamera> = {}): DashboardCamera => ({
  id: 3, name: 'Cam 3', location: 'Zone B', health: 'Online', isMuted: false, mutedUntil: null, muteReason: null, lastSeenAt: null, models: ['PPE'], ...overrides,
})
const ctx: ToastContext = { userId: 1, cameras: [camera()] }

const alert = (level: 'Low' | 'Medium' | 'High', type: 'PPE' | 'Smoke' = 'PPE') =>
  ({ id: 40, type, level, cameraId: 3, cameraName: 'Cam 3', location: 'Zone B' })
const incident = (status: 'Active' | 'Acknowledged' | 'Closed', handlerId: number | null = null) =>
  ({ id: 7, type: 'Fall', status, cameraName: 'Cam 3', location: 'Zone B', handlerId, handler: handlerId ? 'Mona K.' : null })

describe('toToast', () => {
  it('turns alerts into toasts by level, one per camera and type', () => {
    expect(toToast('AlertCreated', alert('Medium'), ctx).show).toMatchObject({
      key: 'alert:3:PPE', tone: 'warning', title: 'PPE missing', message: 'Cam 3 · Zone B', href: '/alerts/40', durationMs: 8000,
    })
    expect(toToast('AlertCreated', alert('Low'), ctx).show?.tone).toBe('info')
    expect(toToast('AlertCreated', alert('High', 'Smoke'), ctx).show).toMatchObject({ tone: 'danger', title: 'Smoke detected', durationMs: 15000 })
  })

  it('dismisses the reviewed Smoke toast and gives a fresh detection its own notification', () => {
    const first = alert('High', 'Smoke')
    expect(toToast('AlertCreated', first, ctx).show?.key).toBe('smoke-alert:40')
    expect(toToast('AlertUpdated', { ...first, status: 'Acknowledged' }, ctx).dismiss).toEqual(['smoke-alert:40'])
    expect(toToast('AlertCreated', { ...first, id: 41 }, ctx).show)
      .toMatchObject({ key: 'smoke-alert:41', href: '/alerts/41' })
  })

  it('keeps a new incident until it is closed', () => {
    expect(toToast('IncidentCreated', incident('Active'), ctx).show).toMatchObject({
      key: 'incident:7', tone: 'danger', title: 'Fall detected', href: '/incidents/7', durationMs: null,
    })
  })

  it('tells others who took an incident, and removes its toast', () => {
    const decision = toToast('IncidentUpdated', incident('Acknowledged', 9), ctx)
    expect(decision.dismiss).toEqual(['incident:7'])
    expect(decision.show).toMatchObject({ title: 'Incident acknowledged', message: 'Mona K. is handling the fall at Cam 3.' })
    expect(toToast('IncidentUpdated', incident('Closed', 9), ctx).show?.title).toBe('Incident closed')
  })

  it('says nothing to the person who acted, but still clears the toast', () => {
    expect(toToast('IncidentUpdated', { ...incident('Acknowledged', 1), changedById: 1 }, ctx)).toEqual({ dismiss: ['incident:7'] })
  })

  it('notifies the assigned operator when a colleague reassigns or closes their incident', () => {
    const update = { ...incident('Acknowledged', 1), changedById: 9, change: 'IncidentReassigned' }
    expect(toToast('IncidentUpdated', update, ctx).show?.title).toBe('Incident reassigned')
    expect(toToast('IncidentUpdated', { ...update, status: 'Closed', change: 'IncidentClosed' }, ctx).show)
      .toMatchObject({ title: 'Incident closed', message: 'Incident #7 · Cam 3' })
  })

  it('names the camera that went offline or came back', () => {
    expect(toToast('CameraStatusChanged', { cameraId: 3, health: 'Offline' }, ctx).show).toMatchObject({
      tone: 'warning', title: 'Camera offline', message: 'Cam 3 stopped reporting. Nothing is watched there until it is back.',
    })
    expect(toToast('CameraStatusChanged', { cameraId: 3, health: 'Online' }, ctx).show?.title).toBe('Camera back online')
    expect(toToast('CameraStatusChanged', { cameraId: 99, health: 'Offline' }, ctx).show?.message).toMatch(/^Camera 99/)
  })

  it('reports a mute starting or ending, with the reason', () => {
    // Later today, so the time is shown without a date whatever day the tests run.
    const later = new Date()
    later.setHours(23, 47, 0, 0)
    const muted = camera({ isMuted: true, mutedUntil: later.toISOString(), muteReason: 'Crane lift' })
    const paused = toToast('CamerasChanged', { action: 'updated', cameraId: 3, camera: muted }, ctx).show
    expect(paused).toMatchObject({ tone: 'warning', title: 'PPE alerts paused' })
    expect(paused?.message).toMatch(/^Cam 3 until \d\d:\d\d · Crane lift\. Fire, smoke and falls still alert\.$/)

    const resumed = toToast('CamerasChanged', { action: 'updated', cameraId: 3, camera: camera() }, { ...ctx, cameras: [muted] })
    expect(resumed.show).toMatchObject({ tone: 'success', title: 'PPE alerts resumed' })
  })

  it('reports a new end time or reason when an already muted camera is muted again', () => {
    const muted = camera({ isMuted: true, mutedUntil: '2026-12-05T17:47:00Z', muteReason: 'Crane lift' })
    const ctxMuted = { ...ctx, cameras: [muted] }
    const longer = { ...muted, mutedUntil: '2026-12-05T19:47:00Z' }
    expect(toToast('CamerasChanged', { action: 'updated', cameraId: 3, camera: longer }, ctxMuted).show)
      .toMatchObject({ key: 'mute:3', tone: 'warning', title: 'PPE pause changed' })
    const otherReason = { ...muted, muteReason: 'Hot work permit' }
    expect(toToast('CamerasChanged', { action: 'updated', cameraId: 3, camera: otherReason }, ctxMuted).show?.message).toContain('Hot work permit')
    // The same instant written differently, or a rename while muted: nothing new about the pause.
    const sameEnd = { ...muted, mutedUntil: '2026-12-05T17:47:00.000Z', name: 'Gate cam' }
    expect(toToast('CamerasChanged', { action: 'updated', cameraId: 3, camera: sameEnd }, ctxMuted)).toEqual({})
  })

  it('stays quiet for other camera edits and alert updates', () => {
    expect(toToast('CamerasChanged', { action: 'updated', cameraId: 3, camera: camera({ name: 'Gate cam' }) }, ctx)).toEqual({})
    expect(toToast('AlertUpdated', alert('Medium'), ctx)).toEqual({})
  })
})

describe('startRealtimeToasts', () => {
  it('compares a camera change with the one just before it, not with the last dashboard load', async () => {
    vi.resetModules()
    let emit: (event: RealtimeEvent, payload: unknown) => void = () => {}
    vi.doMock('../../lib/realtime/realtime', () => ({
      acquireRealtimeConnection: () => () => {},
      subscribeToEvents: (listener: typeof emit) => {
        emit = listener
        return () => {}
      },
    }))
    const shown: string[] = []
    vi.doMock('../../components/ui/toast/toastStore', () => ({
      pushToast: (toast: { title: string }) => shown.push(toast.title),
      dismissToastByKey: () => {},
    }))
    const { startRealtimeToasts: start } = await import('./realtimeToasts')
    const snapshot = [camera()] // the dashboard has not reloaded yet: still unmuted
    const stop = start(() => ({ userId: 1, cameras: snapshot }))

    emit('CamerasChanged', { action: 'updated', cameraId: 3, camera: camera({ isMuted: true, mutedUntil: '2026-12-05T17:47:00Z' }) })
    emit('CamerasChanged', { action: 'updated', cameraId: 3, camera: camera() })

    expect(shown).toEqual(['PPE alerts paused', 'PPE alerts resumed'])
    stop()
    vi.doUnmock('../../lib/realtime/realtime')
    vi.doUnmock('../../components/ui/toast/toastStore')
  })
})
