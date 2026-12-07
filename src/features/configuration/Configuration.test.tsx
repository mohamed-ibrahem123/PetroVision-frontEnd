import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/router'
import { jsonResponse, mockApi } from '../../test/mockApi'
import { signIn } from '../../test/session'
import type { Dashboard } from '../dashboard/api/types'
import type { Camera, CameraModel } from './api/types'

// The SignalR connection is replaced: tests push events through the captured listeners.
const realtime = vi.hoisted(() => ({ listeners: [] as ((event: string, payload: unknown) => void)[] }))
vi.mock('../../lib/realtime/realtime', () => ({
  REALTIME_EVENTS: [],
  acquireRealtimeConnection: () => () => {},
  subscribeToEvents: (listener: (event: string, payload: unknown) => void) => {
    realtime.listeners.push(listener)
    return () => {
      realtime.listeners = realtime.listeners.filter(l => l !== listener)
    }
  },
  subscribeToStatus: () => () => {},
  getRealtimeStatus: () => 'live',
}))

const emit = (event: string, payload: unknown) => act(() => realtime.listeners.forEach(l => l(event, payload)))

afterEach(() => {
  vi.unstubAllGlobals()
  realtime.listeners = []
})

const model = (type: CameraModel['type'], overrides: Partial<CameraModel> = {}): CameraModel => ({
  type, isEnabled: true, confidenceThreshold: 0.7, cooldownMinutes: 2, evidenceRetentionDays: 30, ...overrides,
})

const camera = (overrides: Partial<Camera> = {}): Camera => ({
  id: 1, name: 'Cam 1', location: 'Gate A', streamUrl: 'rtsp://admin:secret@10.0.0.5:554/stream1', health: 'Online',
  isMuted: false, mutedUntil: null, muteReason: null, lastSeenAt: new Date().toISOString(), liveStreamUrl: null,
  hasLiveStream: false, lastFps: 12, models: [model('PPE')], ...overrides,
})

const later = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()

const CAMERAS: Camera[] = [
  camera(),
  camera({ id: 2, name: 'Cam 2', location: 'Zone A', isMuted: true, mutedUntil: later(45), muteReason: 'Crane lift', models: [model('PPE'), model('Fall')] }),
  camera({ id: 4, name: 'Cam 4', location: 'Yard', health: 'Offline', models: [] }),
]

const dashboard = { departmentName: 'Unit 1', needsSetup: false, cameras: [], activeAlerts: 0, openIncidents: 0 } as unknown as Dashboard

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { user: userEvent.setup(), router }
}

describe('Configuration: the camera list', () => {
  it('shows each camera and which hazards it watches, paused PPE included', async () => {
    signIn()
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard), 'GET /api/Cameras': () => jsonResponse(200, CAMERAS) })
    renderAt('/configuration')

    const table = await screen.findByRole('table', { name: 'Cameras and the detection each one runs' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(3)

    const cam2 = within(rows[1]!)
    expect(cam2.getByRole('link', { name: 'Cam 2' })).toHaveAttribute('href', '/configuration/cameras/2')
    expect(cam2.getByText(/^Paused/)).toHaveTextContent(/Paused until .*\d\d:\d\d/)
    expect(within(rows[2]!).getByText(/Offline/)).toBeInTheDocument()
    expect(screen.getByText(/3 cameras · 2 online/)).toBeInTheDocument()
    expect(screen.getByText('· 1 camera not watching anything')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add camera' })).toHaveAttribute('href', '/configuration/cameras/new')
  })

  it('reloads when a camera changes anywhere in the department', async () => {
    signIn()
    let list = CAMERAS.slice(0, 1)
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard), 'GET /api/Cameras': () => jsonResponse(200, list) })
    renderAt('/configuration')
    await screen.findByRole('link', { name: 'Cam 1' })

    list = CAMERAS
    emit('CamerasChanged', { action: 'created', cameraId: 2, camera: CAMERAS[1] })

    expect(await screen.findByRole('link', { name: 'Cam 2' })).toBeInTheDocument()
  })

  it('lets an agent who may only tune models in, without adding cameras', async () => {
    signIn({ role: 'Agent', permissions: ['EditModelSettings'] })
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard), 'GET /api/Cameras': () => jsonResponse(200, CAMERAS) })
    renderAt('/configuration')

    await screen.findByRole('link', { name: 'Cam 1' })
    expect(screen.queryByRole('link', { name: 'Add camera' })).not.toBeInTheDocument()
  })

  it('keeps out an agent without either permission', async () => {
    signIn({ role: 'Agent', permissions: [] })
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard) })
    renderAt('/configuration')

    expect(await screen.findByRole('heading', { name: "You can't change this" })).toBeInTheDocument()
  })
})

describe('Configuration: adding a camera', () => {
  it('checks the fields like the API does before sending anything', async () => {
    signIn()
    const { calls } = mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard) })
    const { user } = renderAt('/configuration/cameras/new')

    await user.click(await screen.findByRole('checkbox', { name: /^PPE/ }))
    await user.click(screen.getByRole('button', { name: 'Add camera' }))
    expect(screen.getByText("Enter the camera's name.")).toBeInTheDocument()
    expect(screen.getByText("Enter the camera's stream URL.")).toBeInTheDocument()

    await user.type(screen.getByLabelText(/Stream URL/), 'ftp://10.0.0.5/stream1')
    await user.tab()
    expect(await screen.findByText('Unsupported stream type "ftp". Use rtsp, rtsps, rtmp, http or https.')).toBeInTheDocument()
    expect(calls.filter(c => c.route.includes('/api/Cameras'))).toHaveLength(0)
  })

  it('tests the connection, adds the camera with the chosen models and opens it', async () => {
    signIn()
    const created = camera({ id: 9, name: 'Cam 9', location: 'Tank area', health: 'Offline', lastSeenAt: null, models: [model('Fire'), model('Smoke')] })
    const { calls } = mockApi({
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'POST /api/Cameras/test-connection': () => jsonResponse(200, { success: true, message: 'Connection test successful.', latencyMs: 34 }),
      'POST /api/Cameras': () => jsonResponse(201, created),
      'GET /api/Cameras/9': () => jsonResponse(200, created),
    })
    const { user, router } = renderAt('/configuration/cameras/new')

    await user.type(await screen.findByLabelText(/^Name/), ' Cam 9 ')
    await user.type(screen.getByLabelText(/^Location/), 'Tank area')
    await user.type(screen.getByLabelText(/Stream URL/), 'rtsp://10.0.0.9:554/stream1')
    await user.click(screen.getByRole('button', { name: 'Test connection' }))
    expect(await screen.findByText('Connection test successful. (34 ms)')).toBeInTheDocument()

    // A result belongs to the URL that was tested.
    await user.type(screen.getByLabelText(/Stream URL/), '0')
    expect(screen.queryByText('Connection test successful. (34 ms)')).not.toBeInTheDocument()

    const addCamera = screen.getByRole('button', { name: 'Add camera' })
    expect(addCamera).toBeDisabled()
    expect(calls.some(c => c.route === 'POST /api/Cameras')).toBe(false)
    const fire = screen.getByRole('checkbox', { name: /^Fire/ })
    await user.click(fire)
    expect(addCamera).toBeEnabled()
    await user.click(fire)
    expect(addCamera).toBeDisabled()
    await user.click(fire)
    await user.click(screen.getByRole('checkbox', { name: /^Smoke/ }))
    await user.click(addCamera)

    expect(await screen.findByRole('heading', { name: 'Cam 9', level: 1 })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/configuration/cameras/9')
    expect(screen.getByText(/Cam 9 was added\. It shows Offline/)).toBeInTheDocument()
    expect(calls.find(c => c.route === 'POST /api/Cameras')?.body).toEqual({
      name: 'Cam 9',
      location: 'Tank area',
      streamUrl: 'rtsp://10.0.0.9:554/stream10',
      liveStreamUrl: null,
      // fire and smoke start at 45 %, where that model is most accurate
      models: [model('Fire', { confidenceThreshold: 0.45 }), model('Smoke', { confidenceThreshold: 0.45 })],
    })
  })

  it('puts a name clash on the name field', async () => {
    signIn()
    mockApi({
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'POST /api/Cameras': () => jsonResponse(409, { status: 409, title: 'Conflict', detail: 'A camera with this name already exists in your department.' }),
    })
    const { user } = renderAt('/configuration/cameras/new')

    await user.type(await screen.findByLabelText(/^Name/), 'Cam 1')
    await user.type(screen.getByLabelText(/^Location/), 'Gate A')
    await user.type(screen.getByLabelText(/Stream URL/), 'rtsp://10.0.0.5/stream1')
    await user.click(screen.getByRole('checkbox', { name: /^PPE/ }))
    await user.click(screen.getByRole('button', { name: 'Add camera' }))

    expect(await screen.findByText('A camera with this name already exists in your department.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Name/)).toHaveAttribute('aria-invalid', 'true')
  })
})

describe('Configuration: one camera', () => {
  it('saves detection: turned-on models, tuning as fractions, every model sent', async () => {
    signIn()
    let current = camera()
    const { calls } = mockApi({
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'GET /api/Cameras/1': () => jsonResponse(200, current),
      'PUT /api/Cameras/1/models': body => {
        current = { ...current, models: (body as CameraModel[]).filter(m => m.isEnabled) }
        return jsonResponse(200, current)
      },
    })
    const { user } = renderAt('/configuration/cameras/1')

    const detection = await screen.findByRole('form', { name: 'Detection models' })
    const save = within(detection).getByRole('button', { name: 'Save detection' })
    expect(save).toBeDisabled()
    const ppe = within(detection).getByRole('switch', { name: /^PPE/ })
    await user.click(ppe)
    expect(save).toBeDisabled()
    expect(within(detection).getByText('Select at least one detection model.')).toBeInTheDocument()
    expect(calls.some(c => c.route.startsWith('PUT'))).toBe(false)
    await user.click(ppe)

    await user.click(within(detection).getByRole('switch', { name: /^Fire/ }))
    const confidence = within(detection).getAllByLabelText('Alert from')[0]!
    await user.clear(confidence)
    await user.type(confidence, '85')
    await user.click(save)

    expect(await within(detection).findByText(/^Saved\./)).toBeInTheDocument()
    expect(calls.find(c => c.route === 'PUT /api/Cameras/1/models')?.body).toEqual([
      model('PPE', { confidenceThreshold: 0.85 }),
      model('Fall', { isEnabled: false }),
      model('Fire', { confidenceThreshold: 0.45 }),
      model('Smoke', { isEnabled: false, confidenceThreshold: 0.45 }),
    ])
    expect(save).toBeDisabled()
  })

  it('does not send tuning outside the limits', async () => {
    signIn()
    const { calls } = mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard), 'GET /api/Cameras/1': () => jsonResponse(200, camera()) })
    const { user } = renderAt('/configuration/cameras/1')

    const detection = await screen.findByRole('form', { name: 'Detection models' })
    const keep = within(detection).getByLabelText('Keep snapshots')
    await user.clear(keep)
    await user.type(keep, '400')
    await user.click(within(detection).getByRole('button', { name: 'Save detection' }))

    expect(await within(detection).findByText('Use 1–365 days.')).toBeInTheDocument()
    expect(calls.some(c => c.route.startsWith('PUT'))).toBe(false)
  })

  it('pauses PPE alerts for a set time with a reason, and resumes them', async () => {
    signIn()
    let current = camera()
    const { calls } = mockApi({
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'GET /api/Cameras/1': () => jsonResponse(200, current),
      'PATCH /api/Cameras/1/mute': body => {
        const change = body as { isMuted: boolean; durationMinutes?: number; reason?: string }
        current = change.isMuted
          ? { ...current, isMuted: true, mutedUntil: later(change.durationMinutes!), muteReason: change.reason! }
          : { ...current, isMuted: false, mutedUntil: null, muteReason: null }
        return jsonResponse(200, current)
      },
    })
    const { user } = renderAt('/configuration/cameras/1')

    const form = await screen.findByRole('form', { name: 'Pause PPE alerts' })
    await user.click(within(form).getByRole('button', { name: 'Pause PPE alerts' }))
    expect(await within(form).findByText(/Say why/)).toBeInTheDocument()

    await user.selectOptions(within(form).getByLabelText(/^For/), '120')
    await user.type(within(form).getByLabelText(/^Reason/), 'Crane lift, permit 2231')
    await user.click(within(form).getByRole('button', { name: 'Pause PPE alerts' }))

    expect(await screen.findByText(/Paused until .*\d\d:\d\d/)).toHaveTextContent(/\(2 h left\)/)
    expect(screen.getByText('Crane lift, permit 2231')).toBeInTheDocument()
    expect(calls.find(c => c.route === 'PATCH /api/Cameras/1/mute')?.body).toEqual({ isMuted: true, durationMinutes: 120, reason: 'Crane lift, permit 2231' })

    await user.click(screen.getByRole('button', { name: 'Resume PPE alerts now' }))
    expect(await screen.findByRole('form', { name: 'Pause PPE alerts' })).toBeInTheDocument()
    expect(calls.filter(c => c.route === 'PATCH /api/Cameras/1/mute').at(-1)?.body).toEqual({ isMuted: false })
  })

  it('removes a camera only after its name is typed', async () => {
    signIn()
    const { calls } = mockApi({
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'GET /api/Cameras/1': () => jsonResponse(200, camera()),
      'DELETE /api/Cameras/1': () => new Response(null, { status: 204 }),
      'GET /api/Cameras': () => jsonResponse(200, CAMERAS.slice(1)),
    })
    const { user, router } = renderAt('/configuration/cameras/1')

    await user.click(await screen.findByRole('button', { name: 'Remove Cam 1…' }))
    const remove = screen.getByRole('button', { name: 'Remove camera' })
    expect(remove).toBeDisabled()
    await user.type(screen.getByLabelText('Type Cam 1 to confirm'), 'Cam 1')
    await user.click(remove)

    expect(await screen.findByText('Cam 1 was removed. Its alerts and incidents stay in the history.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/configuration')
    expect(calls.some(c => c.route === 'DELETE /api/Cameras/1')).toBe(true)
  })

  it("says when someone else changed the camera, keeping this user's unsaved edits", async () => {
    signIn()
    let current = camera()
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard), 'GET /api/Cameras/1': () => jsonResponse(200, current) })
    const { user } = renderAt('/configuration/cameras/1')

    const details = await screen.findByRole('form', { name: 'Camera details' })
    await user.clear(within(details).getByLabelText(/^Location/))
    await user.type(within(details).getByLabelText(/^Location/), 'Gate A north')

    current = { ...current, name: 'Gate cam' }
    emit('CamerasChanged', { action: 'updated', cameraId: 1, camera: current })

    expect(await screen.findByText(/Someone else just changed this camera/)).toBeInTheDocument()
    expect(within(details).getByLabelText(/^Name/)).toHaveValue('Gate cam')
    expect(within(details).getByLabelText(/^Location/)).toHaveValue('Gate A north')
    expect(screen.getByRole('heading', { name: 'Gate cam', level: 1 })).toBeInTheDocument()
  })

  it('ignores events about other cameras and its own saves', async () => {
    signIn()
    let current = camera()
    const { calls } = mockApi({
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'GET /api/Cameras/1': () => jsonResponse(200, current),
      'PUT /api/Cameras/1': body => {
        current = { ...current, ...(body as object) }
        emit('CamerasChanged', { action: 'updated', cameraId: 1, camera: current })
        return jsonResponse(200, current)
      },
    })
    const { user } = renderAt('/configuration/cameras/1')

    const details = await screen.findByRole('form', { name: 'Camera details' })
    emit('CameraStatusChanged', { cameraId: 2, health: 'Offline' })
    await user.clear(within(details).getByLabelText(/^Location/))
    await user.type(within(details).getByLabelText(/^Location/), 'Gate B')
    await user.click(within(details).getByRole('button', { name: 'Save camera' }))

    expect(await within(details).findByText('Saved.')).toBeInTheDocument()
    await waitFor(() => expect(calls.filter(c => c.route === 'GET /api/Cameras/1').length).toBeGreaterThanOrEqual(2))
    expect(screen.queryByText(/Someone else just changed/)).not.toBeInTheDocument()
  })

  it('shows an agent who may only tune models the rest read-only, password hidden', async () => {
    signIn({ role: 'Agent', permissions: ['EditModelSettings'] })
    mockApi({
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'GET /api/Cameras/1': () => jsonResponse(200, camera({ streamUrl: 'rtsp://admin:***@10.0.0.5:554/stream1' })),
    })
    renderAt('/configuration/cameras/1')

    expect(await screen.findByRole('button', { name: 'Save detection' })).toBeInTheDocument()
    expect(screen.getByText('rtsp://admin:***@10.0.0.5:554/stream1')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Camera details' })).not.toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Pause PPE alerts' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument()
  })

  it('says so when the camera is not there', async () => {
    signIn()
    mockApi({
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'GET /api/Cameras/7': () => jsonResponse(404, { status: 404, title: 'Not found', detail: 'Camera not found.' }),
    })
    renderAt('/configuration/cameras/7')

    expect(await screen.findByRole('heading', { name: 'This camera is not here' })).toBeInTheDocument()
  })
})
