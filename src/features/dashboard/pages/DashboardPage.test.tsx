import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../../app/router'
import { formatTime } from '../../../lib/format'
import { jsonResponse, mockApi } from '../../../test/mockApi'
import { signIn } from '../../../test/session'
import type { Dashboard, OwnerDashboard } from '../api/types'

// The SignalR connection is replaced: tests push events through the captured listener.
const realtime = vi.hoisted(() => ({ listeners: [] as ((event: string, payload: unknown) => void)[] }))
vi.mock('../../../lib/realtime/realtime', () => ({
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

const now = new Date()
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000).toISOString()

const dashboard = (overrides: Partial<Dashboard> = {}): Dashboard => ({
  departmentName: 'Unit 1',
  setup: { camerasAdded: 3, camerasWithModels: 3, isComplete: true },
  needsSetup: false,
  activeAlerts: 7,
  activeAlertsByLevel: { low: 5, medium: 2, high: 0 },
  openIncidents: 0,
  activeIncident: null,
  camerasOnline: 2,
  camerasTotal: 3,
  modelsRunning: 3,
  modelTypes: ['PPE', 'Fall', 'Fire'],
  latestEvents: [
    { id: 11, kind: 'Alert', title: 'PPE missing', description: 'Cam 2 · Zone A', level: 'MEDIUM', status: 'New', cameraId: 2, time: minutesAgo(3) },
    { id: 10, kind: 'Alert', title: 'PPE missing', description: 'Cam 1 · Gate A', level: 'LOW', status: 'Dismissed', cameraId: 1, time: minutesAgo(9) },
  ],
  cameras: [
    { id: 1, name: 'Cam 1', location: 'Gate A', health: 'Online', isMuted: false, mutedUntil: null, muteReason: null, lastSeenAt: minutesAgo(0), models: ['PPE'] },
    { id: 2, name: 'Cam 2', location: 'Zone A', health: 'Online', isMuted: false, mutedUntil: null, muteReason: null, lastSeenAt: minutesAgo(0), models: ['PPE', 'Fall'] },
    { id: 4, name: 'Cam 4', location: 'Yard', health: 'Offline', isMuted: false, mutedUntil: null, muteReason: null, lastSeenAt: minutesAgo(50), models: ['PPE'] },
  ],
  attention: { pendingSignups: 2, pendingCameraRequests: 1, cameraRequesters: ['Mona K.'] },
  ...overrides,
})

const INCIDENT = {
  id: 5, kind: 'Incident', title: 'Fall detected', description: 'Cam 3 · Zone B', level: 'INCIDENT', status: 'Active', cameraId: 3, time: minutesAgo(1),
} as const

function SignInStub() {
  const { state } = useLocation()
  return <p>sign in: {state?.notice}</p>
}

function renderApp({ realSignIn = false } = {}) {
  const router = createMemoryRouter(
    realSignIn ? routes : routes.map(r => (r.path === '/sign-in' ? { ...r, element: <SignInStub /> } : r)),
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />)
  return userEvent.setup()
}

afterEach(() => {
  vi.unstubAllGlobals()
  realtime.listeners = []
})

describe('Dashboard (manager)', () => {
  it('shows the summary, events, cameras and what needs attention', async () => {
    signIn()
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard()) })
    renderApp()

    expect(await screen.findByRole('heading', { name: 'Dashboard', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('Unit 1 · live status of your department')).toBeInTheDocument()

    const summary = screen.getByRole('region', { name: 'Summary' })
    expect(within(summary).getByText('5 Low · 2 Medium')).toBeInTheDocument()
    expect(within(summary).getByText('PPE · Fall · Fire')).toBeInTheDocument()
    expect(within(summary).getByText('1 camera offline')).toBeInTheDocument()

    const events = screen.getByRole('region', { name: 'Latest events' })
    expect(within(events).getAllByRole('listitem')).toHaveLength(2)
    expect(within(events).getByText('Cam 1 · Gate A · Dismissed')).toBeInTheDocument()
    expect(within(events).getByRole('link', { name: /view ppe missing, cam 2/i })).toHaveAttribute('href', '/alerts/11')

    expect(within(screen.getByRole('region', { name: 'Camera health' })).getByText(/offline · last seen/)).toBeInTheDocument()
    expect(screen.getByText('Monitoring 2 of 3 cameras. 1 camera is offline and should be checked.')).toBeInTheDocument()
    expect(screen.getByRole('meter', { name: 'Camera availability' })).toHaveAttribute('aria-valuenow', '67')

    const attention = screen.getByRole('region', { name: 'Needs your attention' })
    expect(within(attention).getByText('2 waiting for approval')).toBeInTheDocument()
    expect(within(attention).getByText('1 request from Mona K.')).toBeInTheDocument()
    expect(within(attention).getByText('Cam 4 offline')).toBeInTheDocument()
  })

  it('shows a muted camera, until when and why, and asks the manager to keep an eye on it', async () => {
    signIn()
    const until = new Date(now.getTime() + 45 * 60_000)
    const cameras = dashboard().cameras.map(c =>
      c.id === 2 ? { ...c, isMuted: true, mutedUntil: until.toISOString(), muteReason: 'Crane lift at zone A' } : c,
    )
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard({ cameras })) })
    renderApp()

    const health = await screen.findByRole('region', { name: 'Camera health' })
    expect(within(health).getByText(`online · PPE paused until ${formatTime(until)}`)).toBeInTheDocument()
    expect(within(health).getByText('Reason: Crane lift at zone A')).toBeInTheDocument()

    const attention = screen.getByRole('region', { name: 'Needs your attention' })
    expect(within(attention).getByText('Cam 2: PPE alerts paused')).toBeInTheDocument()
    expect(within(attention).getByText(`Until ${formatTime(until)} · Crane lift at zone A`)).toBeInTheDocument()
    expect(screen.getByText(/PPE alerts are paused on 1 camera\./)).toBeInTheDocument()
  })

  it('still shows the mute of a camera that is offline', async () => {
    signIn()
    const until = new Date(now.getTime() + 15 * 60_000)
    const cameras = dashboard().cameras.map(c =>
      c.id === 4 ? { ...c, isMuted: true, mutedUntil: until.toISOString(), muteReason: 'Testing mute' } : c,
    )
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard({ cameras })) })
    renderApp()

    const health = await screen.findByRole('region', { name: 'Camera health' })
    expect(within(health).getByText(`offline · last seen ${formatTime(minutesAgo(50))} · PPE paused until ${formatTime(until)}`)).toBeInTheDocument()
    expect(within(health).getByText('Reason: Testing mute')).toBeInTheDocument()

    const attention = screen.getByRole('region', { name: 'Needs your attention' })
    expect(within(attention).getByText('Cam 4 offline')).toBeInTheDocument()
    expect(within(attention).getByText('Cam 4: PPE alerts paused')).toBeInTheDocument()
  })

  it('puts the counts on the sidebar and shows the management section', async () => {
    signIn()
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard({ openIncidents: 1, activeIncident: INCIDENT })) })
    renderApp()

    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getByRole('link', { name: 'Alerts, 7 open' })).toBeInTheDocument())
    expect(within(nav).getByRole('link', { name: 'Incidents, 1 open' })).toBeInTheDocument()
    expect(within(nav).getByRole('heading', { name: 'Management' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
  })

  it('shows an unacknowledged incident in a banner and acknowledges it', async () => {
    signIn()
    let acknowledged = false
    const api = mockApi({
      'GET /api/Dashboard': () =>
        jsonResponse(200, acknowledged ? dashboard({ openIncidents: 1 }) : dashboard({ openIncidents: 1, activeIncident: INCIDENT })),
      'POST /api/Incidents/5/acknowledge': () => {
        acknowledged = true
        return jsonResponse(200, {})
      },
    })
    const user = renderApp()

    const banner = await screen.findByRole('alert', { name: 'Active incident' })
    expect(banner).toHaveTextContent(/Fall detected · Cam 3 · Zone B/)
    expect(within(banner).getByRole('link', { name: 'View' })).toHaveAttribute('href', '/incidents/5')

    await user.click(within(banner).getByRole('button', { name: 'Acknowledge' }))

    await waitFor(() => expect(screen.queryByRole('alert', { name: 'Active incident' })).not.toBeInTheDocument())
    expect(api.calls.some(c => c.route === 'POST /api/Incidents/5/acknowledge')).toBe(true)
    expect(screen.getByText('1 acknowledged')).toBeInTheDocument()
  })

  it('reloads when the server pushes an event', async () => {
    signIn()
    let alerts = 7
    const api = mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard({ activeAlerts: alerts })) })
    renderApp()
    await screen.findByText('5 Low · 2 Medium')

    alerts = 8
    for (const listener of realtime.listeners) listener('AlertCreated', {})

    await waitFor(() => expect(within(screen.getByRole('region', { name: 'Summary' })).getByText('8')).toBeInTheDocument())
    expect(api.calls.filter(c => c.route === 'GET /api/Dashboard').length).toBeGreaterThanOrEqual(2)
  })

  it('shows the empty state when nothing has happened', async () => {
    signIn()
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard({ latestEvents: [], activeAlerts: 0, activeAlertsByLevel: { low: 0, medium: 0, high: 0 } })) })
    renderApp()

    expect(await screen.findByText('No events yet')).toBeInTheDocument()
    expect(screen.getByText('All clear')).toBeInTheDocument()
  })

  it('walks a new manager through setup', async () => {
    signIn()
    mockApi({
      'GET /api/Dashboard': () =>
        jsonResponse(200, dashboard({ needsSetup: true, setup: { camerasAdded: 1, camerasWithModels: 0, isComplete: false }, cameras: [{ id: 1, name: 'Cam 1', location: 'Gate A', health: 'Offline', isMuted: false, mutedUntil: null, muteReason: null, lastSeenAt: null, models: [] }] })),
    })
    renderApp()

    expect(await screen.findByRole('heading', { name: 'Set up your system' })).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Progress' })).toHaveAttribute('aria-valuenow', '1')
    expect(screen.getByText('Not monitored')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Assign models to Cam 1' })).toHaveAttribute('href', '/configuration/cameras/1')
  })

  it('offers a retry when the dashboard cannot load', async () => {
    signIn()
    let failing = true
    mockApi({ 'GET /api/Dashboard': () => (failing ? jsonResponse(500, {}) : jsonResponse(200, dashboard())) })
    const user = renderApp()

    expect(await screen.findByText(/the server had a problem/i)).toBeInTheDocument()
    failing = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('5 Low · 2 Medium')).toBeInTheDocument()
  })

  it('sends the user to sign in when the session has expired', async () => {
    signIn()
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(401, {}) })
    renderApp({ realSignIn: true })

    expect(await screen.findByRole('status')).toHaveTextContent('Your session has ended. Sign in again to continue.')
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(sessionStorage.getItem('petrovision.session')).toBeNull()
  })
})

describe('Notifications', () => {
  const push = (event: string, payload: unknown) => {
    for (const listener of realtime.listeners) listener(event, payload)
  }

  it('shows a toast for a new alert and merges a burst from the same camera', async () => {
    signIn()
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard()) })
    renderApp()
    await screen.findByText('5 Low · 2 Medium')

    const alert = { id: 41, type: 'PPE', level: 'Medium', cameraId: 2, cameraName: 'Cam 2', location: 'Zone A' }
    push('AlertCreated', alert)
    push('AlertCreated', { ...alert, id: 42 })

    const toast = await screen.findByRole('status', { name: 'PPE missing' })
    expect(toast).toHaveTextContent('Cam 2 · Zone A')
    expect(within(toast).getByLabelText('2 times')).toBeInTheDocument()
    expect(within(toast).getByRole('link', { name: 'View' })).toHaveAttribute('href', '/alerts/42')
  })

  it('keeps an incident on screen until it is dismissed or someone takes it', async () => {
    signIn()
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard()) })
    const user = renderApp()
    await screen.findByText('5 Low · 2 Medium')

    const incident = { id: 8, type: 'Fire', status: 'Active', cameraName: 'Cam 5', location: 'Zone C', handlerId: null, handler: null }
    push('IncidentCreated', incident)
    expect(await screen.findByRole('alert', { name: 'Fire detected' })).toBeInTheDocument()

    push('IncidentUpdated', { ...incident, status: 'Acknowledged', handlerId: 9, handler: 'Mona K.' })
    await waitFor(() => expect(screen.queryByRole('alert', { name: 'Fire detected' })).not.toBeInTheDocument())
    const taken = screen.getByRole('status', { name: 'Incident acknowledged' })
    expect(taken).toHaveTextContent('Mona K. is handling the fire at Cam 5.')

    await user.click(within(taken).getByRole('button', { name: /dismiss/i }))
    expect(screen.queryByRole('status', { name: 'Incident acknowledged' })).not.toBeInTheDocument()
  })

  it('names a camera that goes offline', async () => {
    signIn()
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard()) })
    renderApp()
    await screen.findByText('5 Low · 2 Medium')

    push('CameraStatusChanged', { cameraId: 2, health: 'Offline', lastSeenAt: null })

    expect(await screen.findByRole('status', { name: 'Camera offline' })).toHaveTextContent('Cam 2 stopped reporting.')
  })
})

describe('Dashboard (agent)', () => {
  it('has no management section and no attention panel', async () => {
    signIn({ role: 'Agent', fullName: 'Ahmed S.' })
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard({ attention: null })) })
    renderApp()

    await screen.findByText('5 Low · 2 Medium')
    expect(screen.queryByRole('region', { name: 'Needs your attention' })).not.toBeInTheDocument()
    expect(within(screen.getByRole('navigation', { name: 'Main' })).queryByRole('heading', { name: 'Management' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Configure' })).not.toBeInTheDocument()
    expect(screen.getByText('Safety Agent · Unit 1')).toBeInTheDocument()
  })

  it('sees team log when given that permission', async () => {
    signIn({ role: 'Agent', permissions: ['ViewTeamLogs'] })
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard({ attention: null })) })
    renderApp()

    expect(await within(await screen.findByRole('navigation', { name: 'Main' })).findByRole('link', { name: 'Team log' })).toBeInTheDocument()
  })

  it('waits while the department is being set up', async () => {
    signIn({ role: 'Agent' })
    mockApi({ 'GET /api/Dashboard': () => jsonResponse(200, dashboard({ needsSetup: true, attention: null })) })
    renderApp()

    expect(await screen.findByRole('heading', { name: 'Unit 1 is being set up' })).toBeInTheDocument()
  })
})

describe('Dashboard (owner)', () => {
  it('shows every department', async () => {
    signIn({ role: 'Owner', departmentId: null, departmentName: null, fullName: 'Owner' })
    const owner: OwnerDashboard = {
      departments: 4,
      managersPending: 1,
      majorIncidents: 9,
      incidentsRequiringAttention: 2,
      devicesOnline: 7,
      devicesTotal: 9,
      pendingRequests: 1,
      managerRequests: [{ userId: 20, applicant: 'Sara N.', department: 'Unit 3', status: 'Pending' }],
      recentIncidents: [{ id: 3, type: 'Fire', camera: 'U4-Cam 1', department: 'Unit 4', status: 'Active', time: minutesAgo(2) }],
    }
    const api = mockApi({ 'GET /api/Dashboard/owner': () => jsonResponse(200, owner) })
    renderApp()

    expect(await screen.findByText('All departments · 4 departments')).toBeInTheDocument()
    expect(screen.getByText('Fire detected')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Review Sara N.' })).toHaveAttribute('href', '/team/sign-ups/20')
    expect(api.calls.some(c => c.route === 'GET /api/Dashboard')).toBe(false)
  })
})
