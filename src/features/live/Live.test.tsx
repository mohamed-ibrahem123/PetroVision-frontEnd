import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/router'
import { clearMediaToken } from '../../lib/media/mediaToken'
import { jsonResponse, mockApi } from '../../test/mockApi'
import { signIn } from '../../test/session'
import type { Dashboard, DashboardEvent } from '../dashboard/api/types'
import type { CameraOverview, LiveCamera, LivePage } from './api/types'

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

// jsdom does not load pictures: this one "loads" every src at once, so the tiles show them.
class LoadingImage {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  set src(_: string) {
    queueMicrotask(() => this.onload?.())
  }
}

beforeEach(() => {
  clearMediaToken()
  vi.stubGlobal('Image', LoadingImage)
})

afterEach(() => {
  vi.unstubAllGlobals()
  realtime.listeners = []
})

const incident: DashboardEvent = { id: 7, kind: 'Incident', title: 'Fall detected', description: 'Cam 3 · Zone B', level: 'INCIDENT', status: 'Active', cameraId: 3, time: new Date().toISOString() }

const cam = (id: number, overrides: Partial<LiveCamera> = {}): LiveCamera => ({
  id, name: `Cam ${id}`, location: 'Gate A', health: 'Online', lastSeenAt: new Date().toISOString(), lastFps: 11.6, isMuted: false,
  mutedUntil: null, models: ['PPE'], openAlerts: 0, activeIncident: null, hasLiveView: true, ...overrides,
})

const page = (items: LiveCamera[], overrides: Partial<LivePage> = {}): LivePage => ({
  items, page: 1, pageSize: 9, totalItems: items.length, totalPages: 1, counts: { all: 12, warning: 1, incident: 1, offline: 1 }, ...overrides,
})

const dashboard = { departmentName: 'Unit 1', needsSetup: false, cameras: [], activeAlerts: 0, openIncidents: 0 } as unknown as Dashboard
const MEDIA = { 'POST /api/Auth/media-token': () => jsonResponse(200, { token: 'media-123', expiresAt: new Date(Date.now() + 600_000).toISOString() }) }

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { user: userEvent.setup(), router }
}

const liveCalls = (calls: { route: string }[]) =>
  calls.filter(c => c.route.startsWith('GET /api/Cameras/live')).map(c => Object.fromEntries(new URL(c.route.slice(4), 'http://x').searchParams))

describe('Live monitoring grid', () => {
  it('shows a page of cameras with what needs attention, and the filter counts', async () => {
    signIn()
    const items = [
      cam(1),
      cam(2, { openAlerts: 3 }),
      cam(3, { activeIncident: incident, models: ['PPE', 'Fall'] }),
      cam(6, { health: 'Offline', lastSeenAt: new Date(Date.now() - 600_000).toISOString() }),
    ]
    const { calls } = mockApi({ ...MEDIA, 'GET /api/Dashboard': () => jsonResponse(200, dashboard), 'GET /api/Cameras/live': () => jsonResponse(200, page(items)) })
    renderAt('/live-monitoring')

    const grid = await screen.findByRole('list', { name: 'Cameras' })
    expect(within(grid).getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByText('Unit 1 · 12 cameras · 11 online')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Warning, 1 camera' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All, 12 cameras' })).toHaveAttribute('aria-pressed', 'true')

    const tile2 = within(grid).getByRole('link', { name: /Cam 2/ })
    expect(within(tile2).getByLabelText('3 unhandled alerts')).toBeInTheDocument()
    expect(within(within(grid).getByRole('link', { name: /Cam 3/ })).getByText('Incident')).toBeInTheDocument()
    expect(within(within(grid).getByRole('link', { name: /Cam 6/ })).getByText(/Last seen \d\d:\d\d · reconnecting/)).toBeInTheDocument()
    expect(liveCalls(calls)).toEqual([{ page: '1', pageSize: '9', filter: 'All' }])

    // Pictures carry the short-lived media token, never the session token.
    const picture = await within(tile2).findByRole('img', { name: 'Latest picture from Cam 2' })
    expect(picture.getAttribute('src')).toMatch(/^\/api\/Cameras\/2\/snapshot\?access_token=media-123&t=\d+$/)
    expect(within(grid).queryByRole('img', { name: 'Latest picture from Cam 6' })).not.toBeInTheDocument()   // offline: nothing asked
  })

  it('filters, searches and pages on the server, keeping it all in the address', async () => {
    signIn()
    const { calls } = mockApi({
      ...MEDIA,
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'GET /api/Cameras/live': (_, url) => {
        const p = Number(url.searchParams.get('page'))
        return jsonResponse(200, page([cam(p * 10)], { page: p, totalItems: 12, totalPages: 2 }))
      },
    })
    const { user, router } = renderAt('/live-monitoring')
    await screen.findByRole('link', { name: /Cam 10/ })

    await user.click(screen.getByRole('button', { name: 'Next' }))
    await screen.findByRole('link', { name: /Cam 20/ })
    expect(screen.getByText('Showing 10–12 of 12')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?page=2')

    await user.click(screen.getByRole('button', { name: /^Warning/ }))       // a new filter starts at page 1
    await waitFor(() => expect(liveCalls(calls).at(-1)).toEqual({ page: '1', pageSize: '9', filter: 'Warning' }))
    expect(router.state.location.search).toBe('?filter=Warning')

    await user.type(screen.getByLabelText('Find a camera'), 'gate')
    await waitFor(() => expect(liveCalls(calls).at(-1)).toEqual({ page: '1', pageSize: '9', filter: 'Warning', search: 'gate' }))
    expect(liveCalls(calls).filter(c => c.search)).toHaveLength(1)           // one request for the word, not one per key
  })

  it('reloads when an alert or incident arrives', async () => {
    signIn()
    let items = [cam(1)]
    mockApi({ ...MEDIA, 'GET /api/Dashboard': () => jsonResponse(200, dashboard), 'GET /api/Cameras/live': () => jsonResponse(200, page(items)) })
    renderAt('/live-monitoring')
    await screen.findByRole('link', { name: /Cam 1/ })

    items = [cam(1, { openAlerts: 1 })]
    emit('AlertCreated', { id: 99, cameraId: 1 })

    expect(await screen.findByLabelText('1 unhandled alerts')).toBeInTheDocument()
  })

  it('says why the grid is empty', async () => {
    signIn()
    mockApi({
      ...MEDIA,
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'GET /api/Cameras/live': () => jsonResponse(200, page([], { counts: { all: 4, warning: 0, incident: 0, offline: 0 } })),
    })
    renderAt('/live-monitoring?filter=Offline')

    expect(await screen.findByText('Every camera is online.')).toBeInTheDocument()
  })
})

describe('Live monitoring: one camera', () => {
  const overview = (camera: LiveCamera, latestEvents: DashboardEvent[] = []): CameraOverview => ({ camera, latestEvents })

  it('plays the live view with a media token and shows what runs on the camera', async () => {
    signIn()
    mockApi({
      ...MEDIA,
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'GET /api/Cameras/3/overview': () =>
        jsonResponse(200, overview(cam(3, { location: 'Zone B', models: ['PPE', 'Fall'], isMuted: true, mutedUntil: new Date(Date.now() + 3_600_000).toISOString() }), [incident])),
    })
    renderAt('/live-monitoring/3')

    expect(await screen.findByRole('heading', { name: 'Cam 3 · Zone B', level: 1 })).toBeInTheDocument()
    const video = await screen.findByRole('img', { name: 'Live view of Cam 3' })
    expect(video.getAttribute('src')).toBe('/api/Cameras/3/live?access_token=media-123&attempt=0')

    const status = screen.getByRole('region', { name: 'Status' })
    expect(within(status).getByText('Online · 12 fps')).toBeInTheDocument()
    expect(within(status).getByText(/^Paused until (?:\d{1,2} \w{3}, )?\d\d:\d\d$/)).toBeInTheDocument()       // PPE
    expect(within(status).getByText('Running')).toBeInTheDocument()                          // Falls
    expect(within(status).getAllByText('Off')).toHaveLength(2)                                // Fire, Smoke
    expect(within(screen.getByRole('region', { name: 'Latest events' })).getByRole('link', { name: /Fall detected/ })).toHaveAttribute('href', '/incidents/7')
  })

  it('acknowledges the open incident from the camera screen', async () => {
    signIn()
    let current = cam(3, { activeIncident: incident })
    const { calls } = mockApi({
      ...MEDIA,
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'GET /api/Cameras/3/overview': () => jsonResponse(200, overview(current)),
      'POST /api/Incidents/7/acknowledge': () => {
        current = cam(3, { activeIncident: { ...incident, status: 'Acknowledged' } })
        return jsonResponse(200, {})
      },
    })
    const { user } = renderAt('/live-monitoring/3')

    const card = await screen.findByRole('region', { name: /Incident #7 · Fall/ })
    expect(within(card).getByText(/nobody has acknowledged it yet/)).toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: 'Acknowledge' }))

    expect(await screen.findByText(/someone is handling it/)).toBeInTheDocument()
    expect(calls.some(c => c.route === 'POST /api/Incidents/7/acknowledge')).toBe(true)
    expect(screen.queryByRole('button', { name: 'Acknowledge' })).not.toBeInTheDocument()
  })

  it('explains an offline camera instead of a black video', async () => {
    signIn()
    mockApi({
      ...MEDIA,
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'GET /api/Cameras/4/overview': () => jsonResponse(200, overview(cam(4, { health: 'Offline' }))),
    })
    renderAt('/live-monitoring/4')

    expect(await screen.findByText('Camera feed unavailable')).toBeInTheDocument()
    expect(screen.getByText(/Cam 4 is offline\. Last seen/)).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Live view/ })).not.toBeInTheDocument()
  })

  it('says so when the camera is not in the department', async () => {
    signIn()
    mockApi({
      ...MEDIA,
      'GET /api/Dashboard': () => jsonResponse(200, dashboard),
      'GET /api/Cameras/9/overview': () => jsonResponse(404, { status: 404, title: 'Not found', detail: 'Camera not found.' }),
    })
    renderAt('/live-monitoring/9')

    expect(await screen.findByRole('heading', { name: 'This camera is not here' })).toBeInTheDocument()
  })
})
