import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { jsonResponse, mockApi } from '../../test/mockApi'
import { signIn } from '../../test/session'
import { IncidentDetail } from './IncidentDetail'
import { IncidentList } from './IncidentList'
import type { Incident } from './incidentApi'

type Listener = (name: string, data: unknown) => void
const hub = vi.hoisted((): { emit: Listener } => ({ emit: () => {} }))
vi.mock('../../lib/realtime/realtime', () => ({
  acquireRealtimeConnection: () => () => {},
  subscribeToEvents: (listener: typeof hub.emit) => { hub.emit = listener; return () => {} },
  subscribeToStatus: () => () => {},
  getRealtimeStatus: () => 'live',
}))
vi.mock('../dashboard/dashboardStore', () => ({ scheduleDashboardRefresh: vi.fn() }))

const record: Incident = {
  id: 17, type: 'Fall', status: 'Active', cameraId: 3, cameraName: 'Gate camera', location: 'North gate',
  department: 'Unit 1', handlerId: null, handler: null, confidence: 0.94, evidenceUrl: null, sourceAlertId: null,
  note: null, reportNote: null, createdAt: '2026-12-06T12:00:00Z', closedAt: null,
}
function open(path: string) {
  render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/incidents" element={<IncidentList />} /><Route path="/incidents/:id" element={<IncidentDetail />} />
  </Routes></MemoryRouter>)
  return userEvent.setup()
}
afterEach(() => vi.unstubAllGlobals())

it('keeps status and type filters on live refresh and on returning from a record', async () => {
  signIn({ role: 'Owner' })
  let rows = [record]
  const api = mockApi({
    'GET /api/Incidents/page': () => jsonResponse(200, { items: rows, page: 1, pageSize: 15, totalItems: rows.length, totalPages: 1 }),
    'GET /api/Incidents/17': () => jsonResponse(200, record),
  })
  const user = open('/incidents?status=Active&type=Fall')
  await user.click(await screen.findByRole('link', { name: 'Fall #17' }))
  expect(await screen.findByRole('heading', { name: 'Fall incident #17' })).toBeVisible()
  expect(screen.queryByRole('button', { name: /Acknowledge|Reassign|Close incident/ })).toBeNull()
  await user.click(screen.getByRole('link', { name: 'Incidents' }))
  await screen.findByText('Gate camera')
  expect(screen.queryByRole('button', { name: 'Create incident' })).toBeNull()
  rows = []
  act(() => hub.emit('IncidentUpdated', { ...record, status: 'Closed' }))
  await screen.findByRole('heading', { name: 'No matching incidents' })
  expect(api.calls.at(-1)?.route).toBe('GET /api/Incidents/page?page=1&status=Active&type=Fall')
})

it('reloads after a conflicting acknowledgement and enforces agent actions', async () => {
  signIn({ role: 'Agent', permissions: [] })
  let current = record
  mockApi({
    'GET /api/Incidents/17': () => jsonResponse(200, current),
    'POST /api/Incidents/17/acknowledge': () => {
      current = { ...record, status: 'Acknowledged', handler: 'Sam', handlerId: 6 }
      return jsonResponse(409, { detail: 'Already acknowledged.' })
    },
  })
  const user = open('/incidents/17')
  await user.click(await screen.findByRole('button', { name: 'Acknowledge' }))
  expect(await screen.findByText('Sam')).toBeVisible()
  expect(screen.getByRole('alert')).toHaveTextContent('Already acknowledged.')
  expect(screen.queryByRole('button', { name: 'Reassign' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Acknowledge' })).toBeNull()
})

it('retains both notes and disables all changes after closure', async () => {
  signIn({ role: 'Agent', permissions: ['ReassignIncidents'] })
  let current: Incident = { ...record, note: 'Radio report', reportNote: 'Radio report' }
  const api = mockApi({
    'GET /api/Incidents/17': () => jsonResponse(200, current),
    'POST /api/Incidents/17/close': () => {
      current = { ...current, status: 'Closed', note: 'Crew notified', closedAt: '2026-12-06T13:00:00Z' }
      return jsonResponse(200, current)
    },
  })
  const user = open('/incidents/17')
  expect(await screen.findByRole('button', { name: 'Reassign' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Close incident' }))
  const modal = within(screen.getByRole('dialog'))
  await user.type(modal.getByRole('textbox'), '   ')
  expect(modal.getByRole('button', { name: 'Confirm close' })).toBeDisabled()
  await user.type(modal.getByRole('textbox'), 'Crew notified  ')
  await user.click(modal.getByRole('button', { name: 'Confirm close' }))
  expect(await screen.findByText('Crew notified')).toBeVisible()
  expect(screen.getByText('Radio report')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Close incident' })).toBeNull()
  expect(api.calls).toContainEqual({ route: 'POST /api/Incidents/17/close', body: { note: 'Crew notified' } })
})
