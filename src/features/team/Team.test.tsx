import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/router'
import { jsonResponse, mockApi } from '../../test/mockApi'
import { signIn } from '../../test/session'
import type { Dashboard } from '../dashboard/api/types'
import type { Agent, AgentDetail, CameraRequest, SignupRequest } from './api/types'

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

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  realtime.listeners = []
})

const dashboard = {
  departmentName: 'Unit 1', needsSetup: false, cameras: [], activeAlerts: 0, openIncidents: 0,
  attention: { pendingSignups: 2, pendingCameraRequests: 1, cameraRequesters: ['Mona K.'] },
} as unknown as Dashboard
const DASHBOARD = { 'GET /api/Dashboard': () => jsonResponse(200, dashboard) }

const signup = (overrides: Partial<SignupRequest> = {}): SignupRequest => ({
  userId: 21, fullName: 'Youssef R.', employeeCode: '4852', email: 'youssef@mail.com', role: 'Agent', departmentId: 1,
  department: 'Unit 1', appliedAt: new Date().toISOString(), attempt: 1, maxAttempts: 3, ...overrides,
})

const agent = (overrides: Partial<AgentDetail> = {}): AgentDetail => ({
  id: 3, fullName: 'Ahmed S.', employeeCode: '4710', email: 'ahmed@mail.com', status: 'Active', isOnline: true,
  lastActiveAt: new Date().toISOString(), createdAt: '2026-11-01T08:00:00Z', permissions: ['ReassignIncidents', 'PostAnnouncements'],
  department: 'Unit 1', handledIncidents: 12, ...overrides,
})

const cameraRequest = (overrides: Partial<CameraRequest> = {}): CameraRequest => ({
  id: 9, type: 'Add', status: 'Pending', cameraId: null, before: null,
  after: { name: 'Cam 13', location: 'Zone D', streamUrl: 'rtsp://10.20.4.31/zone-d', models: ['PPE'] },
  reason: null, requestedById: 4, requestedBy: 'Mona K.', createdAt: new Date().toISOString(),
  reviewedBy: null, reviewedAt: null, reviewNote: null, ...overrides,
})

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { user: userEvent.setup(), router }
}

const emit = (event: string, payload: unknown) => act(() => realtime.listeners.forEach(l => l(event, payload)))

describe('Management Team access', () => {
  it('is the manager’s: an agent is told who manages the team', async () => {
    signIn({ role: 'Agent' })
    mockApi(DASHBOARD)
    renderAt('/team/agents')

    expect(await screen.findByText(/Only your department manager approves people/)).toBeInTheDocument()
  })

  it('opens on the sign-up requests, with the pending counts on the tabs', async () => {
    signIn()
    mockApi({ ...DASHBOARD, 'GET /api/SignupRequests': () => jsonResponse(200, [signup(), signup({ userId: 22, fullName: 'Nour A.', attempt: 2 })]) })
    const { router } = renderAt('/team')

    expect(await screen.findByRole('link', { name: 'Review Youssef R.' })).toHaveAttribute('href', '/team/sign-ups/21')
    expect(router.state.location.pathname).toBe('/team/sign-ups')
    expect(screen.getByText('Request 2 of 3')).toBeInTheDocument()
    const tabs = screen.getByRole('navigation', { name: 'Management Team' })
    expect(await within(tabs).findByLabelText('2 pending')).toBeInTheDocument()
    expect(within(tabs).getByLabelText('1 pending')).toBeInTheDocument()
  })

  it('reloads the list when a sign-up request arrives', async () => {
    signIn()
    let list = [signup()]
    mockApi({ ...DASHBOARD, 'GET /api/SignupRequests': () => jsonResponse(200, list) })
    renderAt('/team/sign-ups')
    await screen.findByText('Youssef R.')

    list = [...list, signup({ userId: 23, fullName: 'Salma M.' })]
    emit('TeamRequestsChanged', { kind: 'camera' })
    emit('TeamRequestsChanged', { kind: 'signup' })

    expect(await screen.findByText('Salma M.')).toBeInTheDocument()
  })
})

describe('Sign-up request review', () => {
  it('approves with the Senior template and goes back to the list', async () => {
    signIn()
    const { calls } = mockApi({
      ...DASHBOARD,
      'GET /api/SignupRequests/21': () => jsonResponse(200, signup()),
      'POST /api/SignupRequests/21/approve': () => jsonResponse(200, signup()),
      'GET /api/SignupRequests': () => jsonResponse(200, []),
    })
    const { user, router } = renderAt('/team/sign-ups/21')

    expect(await screen.findByRole('heading', { name: 'Request: Youssef R.' })).toBeInTheDocument()
    const toggles = screen.getByRole('group', { name: 'Permissions' })
    expect(within(toggles).getAllByRole('switch').every(s => !(s as HTMLInputElement).checked)).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Apply Senior template' }))
    expect(within(toggles).getByRole('switch', { name: 'Manage cameras' })).not.toBeChecked()
    expect(within(toggles).getByRole('switch', { name: 'Reassign incidents' })).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Approve' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/team/sign-ups'))
    expect(calls.find(c => c.route === 'POST /api/SignupRequests/21/approve')?.body).toEqual({
      permissions: ['ReassignIncidents', 'ViewTeamLogs', 'PostAnnouncements'],
    })
    expect(await screen.findByText('Request approved')).toBeInTheDocument()
  })

  it('needs a reason to reject, and says how many requests are left', async () => {
    signIn()
    const { calls } = mockApi({
      ...DASHBOARD,
      'GET /api/SignupRequests/21': () => jsonResponse(200, signup({ attempt: 2 })),
      'POST /api/SignupRequests/21/reject': () => jsonResponse(200, signup()),
      'GET /api/SignupRequests': () => jsonResponse(200, []),
    })
    const { user, router } = renderAt('/team/sign-ups/21')

    await user.click(await screen.findByRole('button', { name: 'Reject' }))
    const dialog = screen.getByRole('dialog', { name: 'Reject request' })
    expect(within(dialog).getByText(/They can send a new request \(1 left\)/)).toBeInTheDocument()
    const confirm = within(dialog).getByRole('button', { name: 'Reject request' })
    expect(confirm).toBeDisabled()
    expect(within(dialog).getByLabelText('Reason (required)')).toHaveFocus()

    await user.type(within(dialog).getByLabelText('Reason (required)'), '  Badge photo is unreadable ')
    await user.click(confirm)

    await waitFor(() => expect(router.state.location.pathname).toBe('/team/sign-ups'))
    expect(calls.find(c => c.route === 'POST /api/SignupRequests/21/reject')?.body).toEqual({ reason: 'Badge photo is unreadable' })
  })

  it('says so when someone else already decided the request', async () => {
    signIn()
    mockApi({
      ...DASHBOARD,
      'GET /api/SignupRequests/21': () => jsonResponse(200, signup()),
      'POST /api/SignupRequests/21/approve': () => jsonResponse(404, { detail: 'Sign-up request not found.' }),
    })
    const { user } = renderAt('/team/sign-ups/21')

    await user.click(await screen.findByRole('button', { name: 'Approve' }))

    expect(await screen.findByText(/already decided/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()
  })
})

describe('Agents', () => {
  it('shows active agents, and expired ones can be reactivated', async () => {
    signIn()
    const expired: Agent = { ...agent({ id: 5, fullName: 'Omar H.', employeeCode: '4833', status: 'Expired', isOnline: false }) }
    const { calls } = mockApi({
      ...DASHBOARD,
      'GET /api/Agents': (_, url) =>
        jsonResponse(200, url.searchParams.get('status') === 'Expired' ? [expired] : [agent(), agent({ id: 4, fullName: 'Mona K.', isOnline: false })]),
      'POST /api/Agents/5/reactivate': () => jsonResponse(200, { ...expired, status: 'Active' }),
    })
    const { user, router } = renderAt('/team/agents')

    expect(await screen.findByRole('link', { name: 'Open Ahmed S.' })).toHaveAttribute('href', '/team/agents/3')
    const ahmed = screen.getByText('Ahmed S.').closest('tr')!
    expect(within(ahmed).getByText('Online')).toBeInTheDocument()
    expect(within(ahmed).getByText('now')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Expired' }))
    expect(router.state.location.search).toBe('?show=expired')
    await user.click(await screen.findByRole('button', { name: 'Reactivate Omar H.' }))

    expect(await screen.findByText('Account reactivated')).toBeInTheDocument()
    expect(screen.queryByText('Omar H.')).not.toBeInTheDocument()
    expect(calls.some(c => c.route === 'POST /api/Agents/5/reactivate')).toBe(true)
  })
})

describe('Agent profile', () => {
  const routesFor = (detail = agent()) => ({
    ...DASHBOARD,
    'GET /api/Agents/3': () => jsonResponse(200, detail),
    'GET /api/Activity/team': () =>
      jsonResponse(200, [
        { id: 1, time: new Date().toISOString(), userId: 3, user: 'Ahmed S.', action: 'IncidentClosed', entityType: 'Incident', entityId: 1041, item: 'Incident #1041', details: 'False alarm' },
      ]),
  })

  it('shows the profile and recent activity', async () => {
    signIn()
    const { calls } = mockApi(routesFor())
    renderAt('/team/agents/3')

    expect(await screen.findByRole('heading', { name: 'Ahmed S.' })).toBeInTheDocument()
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(await screen.findByText('Closed Incident #1041 · False alarm')).toBeInTheDocument()
    expect(calls.find(c => c.route.startsWith('GET /api/Activity/team'))?.route).toContain('userId=3&take=5')
  })

  it('saves permission changes only after Save, and Cancel puts them back', async () => {
    signIn()
    const { calls } = mockApi({
      ...routesFor(),
      'PUT /api/Agents/3/permissions': body => jsonResponse(200, { ...agent(), ...(body as object) }),
    })
    const { user } = renderAt('/team/agents/3')

    const cameras = await screen.findByRole('switch', { name: 'Manage cameras' })
    await user.click(cameras)
    expect(screen.getByText('You have unsaved changes.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(cameras).not.toBeChecked()
    expect(screen.queryByText('You have unsaved changes.')).not.toBeInTheDocument()

    await user.click(cameras)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Permissions saved')).toBeInTheDocument()
    expect(calls.find(c => c.route === 'PUT /api/Agents/3/permissions')?.body).toEqual({
      permissions: ['ManageCameras', 'ReassignIncidents', 'PostAnnouncements'],
    })
    expect(screen.queryByText('You have unsaved changes.')).not.toBeInTheDocument()
  })

  it('turning a permission off and on again is not a change', async () => {
    signIn()
    mockApi(routesFor())
    const { user } = renderAt('/team/agents/3')

    const reassign = await screen.findByRole('switch', { name: 'Reassign incidents' })
    await user.click(reassign)
    await user.click(reassign)

    expect(screen.queryByText('You have unsaved changes.')).not.toBeInTheDocument()
  })

  it('asks before leaving with unsaved changes', async () => {
    signIn()
    mockApi({ ...routesFor(), 'GET /api/Agents': () => jsonResponse(200, [agent()]) })
    const { user, router } = renderAt('/team/agents/3')

    await user.click(await screen.findByRole('switch', { name: 'View Team Logs' }))
    await user.click(screen.getByRole('link', { name: 'Back' }))

    const dialog = await screen.findByRole('dialog', { name: 'Leave without saving?' })
    await user.click(within(dialog).getByRole('button', { name: 'Stay' }))
    expect(router.state.location.pathname).toBe('/team/agents/3')
    expect(screen.getByRole('switch', { name: 'View Team Logs' })).toBeChecked()
  })

  it('ends the service after a confirmation', async () => {
    signIn()
    const { calls } = mockApi({
      ...routesFor(),
      'POST /api/Agents/3/end-service': () => jsonResponse(200, agent({ status: 'Expired' })),
      'GET /api/Agents': () => jsonResponse(200, []),
    })
    const { user, router } = renderAt('/team/agents/3')

    await user.click(await screen.findByRole('button', { name: 'End service' }))
    const dialog = screen.getByRole('dialog', { name: 'End service' })
    await user.keyboard('{Escape}')
    expect(dialog).not.toBeInTheDocument()
    expect(calls.some(c => c.route.endsWith('/end-service'))).toBe(false)

    await user.click(screen.getByRole('button', { name: 'End service' }))
    await user.click(within(screen.getByRole('dialog', { name: 'End service' })).getByRole('button', { name: 'End service' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/team/agents'))
    expect(calls.some(c => c.route === 'POST /api/Agents/3/end-service')).toBe(true)
    expect(await screen.findByText('Service ended')).toBeInTheDocument()
  })
})

describe('Permissions table', () => {
  it('applies the Senior template to the selected agents and saves only the changed rows', async () => {
    signIn()
    const mona = agent({ id: 4, fullName: 'Mona K.', permissions: ['ManageCameras'] })
    const { calls } = mockApi({
      ...DASHBOARD,
      'GET /api/Agents': () => jsonResponse(200, [agent(), mona]),
      'PUT /api/Agents/permissions': body =>
        jsonResponse(200, (body as { agents: { agentId: number; permissions: string[] }[] }).agents.map(a => ({ ...agent({ id: a.agentId }), permissions: a.permissions }))),
    })
    const { user } = renderAt('/team/permissions')

    const apply = await screen.findByRole('button', { name: 'Apply Senior template to selected' })
    expect(apply).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: 'Select Ahmed S.' }))
    await user.click(apply)

    expect(screen.getByRole('switch', { name: 'View Team Logs for Ahmed S.' })).toBeChecked()
    expect(screen.getByRole('switch', { name: 'View Team Logs for Mona K.' })).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Permissions saved')).toBeInTheDocument()
    expect(calls.find(c => c.route === 'PUT /api/Agents/permissions')?.body).toEqual({
      agents: [{ agentId: 3, permissions: ['ReassignIncidents', 'ViewTeamLogs', 'PostAnnouncements'] }],
    })
    expect(screen.getByRole('checkbox', { name: 'Select Ahmed S.' })).not.toBeChecked()
  })

  it('keeps the changes on screen when the save fails', async () => {
    signIn()
    mockApi({
      ...DASHBOARD,
      'GET /api/Agents': () => jsonResponse(200, [agent()]),
      'PUT /api/Agents/permissions': () => jsonResponse(409, { detail: "Ahmed S.'s account is expired. Reactivate it before changing permissions." }),
    })
    const { user } = renderAt('/team/permissions')

    await user.click(await screen.findByRole('switch', { name: 'Manage cameras for Ahmed S.' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText(/account is expired/)).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Manage cameras for Ahmed S.' })).toBeChecked()
    expect(screen.getByText('You have unsaved changes.')).toBeInTheDocument()
  })
})

describe('Camera requests', () => {
  it('lists pending requests and filters by status', async () => {
    signIn()
    const { calls } = mockApi({
      ...DASHBOARD,
      'GET /api/CameraRequests': (_, url) =>
        jsonResponse(200, url.searchParams.get('status') === 'Approved'
          ? [cameraRequest({ id: 2, type: 'Edit', status: 'Approved', requestedBy: 'Ahmed S.', after: { name: 'Cam 4', location: 'Yard', streamUrl: 'rtsp://x', models: [] } })]
          : [cameraRequest()]),
    })
    const { user } = renderAt('/team/camera-requests')

    expect(await screen.findByRole('link', { name: 'Review add request for Cam 13' })).toHaveAttribute('href', '/team/camera-requests/9')
    await user.click(screen.getByRole('button', { name: 'Approved' }))

    expect(await screen.findByRole('link', { name: 'View edit request for Cam 4' })).toBeInTheDocument()
    expect(calls.map(c => c.route)).toContain('GET /api/CameraRequests?status=Approved')
  })

  it('shows what an edit changes and approves it', async () => {
    signIn()
    const edit = cameraRequest({
      type: 'Edit', cameraId: 4,
      before: { name: 'Cam 4', location: 'Yard', streamUrl: 'rtsp://10.0.0.4/a', models: ['PPE'] },
      after: { name: 'Cam 4', location: 'North yard', streamUrl: 'rtsp://10.0.0.4/a', models: ['PPE'] },
    })
    const { calls } = mockApi({
      ...DASHBOARD,
      'GET /api/CameraRequests/9': () => jsonResponse(200, edit),
      'POST /api/CameraRequests/9/approve': () => jsonResponse(200, { ...edit, status: 'Approved' }),
      'GET /api/CameraRequests': () => jsonResponse(200, []),
    })
    const { user, router } = renderAt('/team/camera-requests/9')

    const location = await screen.findByRole('row', { name: /Location/ })
    expect(within(location).getByText('Yard')).toBeInTheDocument()
    expect(within(location).getByText('North yard')).toHaveClass(/changed/)
    expect(within(screen.getByRole('row', { name: /Name/ })).getAllByText('Cam 4')[1]).not.toHaveClass(/changed/)

    await user.click(screen.getByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/team/camera-requests'))
    expect(calls.some(c => c.route === 'POST /api/CameraRequests/9/approve')).toBe(true)
  })

  it('shows the API’s reason when the request cannot be approved', async () => {
    signIn()
    mockApi({
      ...DASHBOARD,
      'GET /api/CameraRequests/9': () => jsonResponse(200, cameraRequest()),
      'POST /api/CameraRequests/9/approve': () =>
        jsonResponse(409, { detail: 'A camera with this name was added meanwhile. Reject this request or rename the camera.' }),
    })
    const { user } = renderAt('/team/camera-requests/9')

    await user.click(await screen.findByRole('button', { name: 'Approve' }))

    expect(await screen.findByText(/was added meanwhile/)).toBeInTheDocument()
  })

  it('shows a decided request without the decision buttons', async () => {
    signIn()
    mockApi({
      ...DASHBOARD,
      'GET /api/CameraRequests/9': () =>
        jsonResponse(200, cameraRequest({ status: 'Rejected', reviewedBy: 'Adam Ali', reviewedAt: new Date().toISOString(), reviewNote: 'Use the zone camera' })),
    })
    renderAt('/team/camera-requests/9')

    expect(await screen.findByText('Use the zone camera')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Test connection' })).not.toBeInTheDocument()
  })
})

describe('Facility owner account review', () => {
  it('requires a role and department, then routes the request to the manager', async () => {
    signIn({ role: 'Owner' })
    const applicant = signup({ role: 'Unassigned', department: null, departmentId: null })
    const { calls } = mockApi({
      'GET /api/SignupRequests/21': () => jsonResponse(200, applicant),
      'GET /api/SignupRequests': () => jsonResponse(200, [applicant]),
      'GET /api/Departments': () => jsonResponse(200, [{ id: 9, name: 'Process Safety' }]),
      'POST /api/SignupRequests/21/route': () => jsonResponse(200, { ...applicant, role: 'Agent', departmentId: 9 }),
    })
    const { user, router } = renderAt('/team/sign-ups/21')
    const approve = await screen.findByRole('button', { name: 'Approve' })
    expect(approve).toBeDisabled()
    await user.selectOptions(screen.getByRole('combobox', { name: /role/i }), 'Agent')
    await user.selectOptions(screen.getByRole('combobox', { name: /department/i }), '9')
    expect(approve).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Send to manager' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/team/sign-ups'))
    expect(calls.find(call => call.route.endsWith('/route'))?.body).toEqual({ departmentId: 9 })
  })
})
