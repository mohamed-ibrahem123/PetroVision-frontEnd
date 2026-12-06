import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { jsonResponse, mockApi } from '../../test/mockApi'
import { signIn } from '../../test/session'
import { AlertDetailPage } from './AlertDetailPage'
import { AlertsPage } from './AlertsPage'
import type { AlertRecord } from './alertsApi'

vi.mock('../../lib/realtime/realtime', () => ({
  acquireRealtimeConnection: () => () => {},
  subscribeToEvents: () => () => {},
  subscribeToStatus: () => () => {},
  getRealtimeStatus: () => 'live',
}))
vi.mock('../dashboard/dashboardStore', () => ({
  scheduleDashboardRefresh: vi.fn(),
  useDashboard: () => ({ data: { cameras: [{ id: 4, name: 'Gate camera' }], activeAlerts: 1 } }),
}))

const record: AlertRecord = {
  id: 32, type: 'Smoke', level: 'High', status: 'New', reason: 'Smoke near the gate', confidence: 0.94,
  cameraId: 4, cameraName: 'Gate camera', location: 'North', createdAt: '2026-12-07T12:00:00Z',
  evidenceUrl: null, handledBy: null, handledAt: null, dismissReason: null, incidentId: null,
}

function open(path: string) {
  signIn({ role: 'Agent' })
  render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/alerts" element={<AlertsPage />} />
    <Route path="/alerts/:id" element={<AlertDetailPage />} />
    <Route path="/incidents/:id" element={<h1>Linked incident</h1>} />
  </Routes></MemoryRouter>)
  return userEvent.setup()
}

afterEach(() => vi.unstubAllGlobals())

it('preserves server filters when going to an alert and back', async () => {
  const api = mockApi({
    'GET /api/Alerts/page': () => jsonResponse(200, { items: [record], page: 1, pageSize: 15, totalItems: 1, totalPages: 1 }),
    'GET /api/Alerts/32': () => jsonResponse(200, record),
  })
  const user = open('/alerts?status=New&cameraId=4&level=High')
  await user.click(await screen.findByRole('link', { name: /Smoke detected #32/ }))
  await user.click(await screen.findByRole('link', { name: 'All alerts' }))
  await screen.findByRole('table')
  expect(api.calls.at(-1)?.route).toBe('GET /api/Alerts/page?page=1&cameraId=4&status=New&level=High')
})

it('requires a dismissal reason and reflects the saved state and handler', async () => {
  let current = record
  const api = mockApi({
    'GET /api/Alerts/32': () => jsonResponse(200, current),
    'POST /api/Alerts/32/dismiss': () => {
      current = { ...record, status: 'Dismissed', handledBy: 'Sam', handledAt: record.createdAt, dismissReason: 'Reflection' }
      return jsonResponse(200, current)
    },
  })
  const user = open('/alerts/32')
  await user.click(await screen.findByRole('button', { name: 'Dismiss alert' }))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByRole('button', { name: 'Confirm dismissal' })).toBeDisabled()
  await user.selectOptions(dialog.getByRole('combobox'), 'Reflection')
  await user.click(dialog.getByRole('button', { name: 'Confirm dismissal' }))
  expect(await screen.findByText('Dismissed by Sam')).toBeVisible()
  expect(api.calls).toContainEqual({ route: 'POST /api/Alerts/32/dismiss', body: { reason: 'Reflection' } })
  expect(screen.queryByRole('button', { name: 'Acknowledge alert' })).toBeNull()
})

it('links to the winning incident after a conflicting escalation', async () => {
  let current = record
  mockApi({
    'GET /api/Alerts/32': () => jsonResponse(200, current),
    'POST /api/Alerts/32/escalate': () => {
      current = { ...record, status: 'Acknowledged', incidentId: 41 }
      return jsonResponse(409, { detail: 'This alert was already escalated to an incident.' })
    },
  })
  const user = open('/alerts/32')
  await user.click(await screen.findByRole('button', { name: 'Escalate to incident' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create incident' }))
  expect(await screen.findByRole('link', { name: 'View incident #41' })).toHaveAttribute('href', '/incidents/41')
  expect(screen.getByRole('alert')).toHaveTextContent('already escalated')
})
