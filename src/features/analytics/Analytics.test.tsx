import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { jsonResponse, mockApi } from '../../test/mockApi'
import { signIn } from '../../test/session'
import { AnalyticsPage } from './AnalyticsPage'
import type { AnalyticsReport } from './analyticsApi'

vi.mock('../../lib/realtime/realtime', () => ({
  acquireRealtimeConnection: () => () => {},
  subscribeToEvents: () => () => {},
  subscribeToStatus: () => () => {},
  getRealtimeStatus: () => 'live',
}))

const report: AnalyticsReport = {
  from: '2026-12-01T00:00:00Z', to: '2026-12-07T12:00:00Z', days: 7, warnings: 3, previousWarnings: 2,
  warningsChangePercent: 50, incidents: 1, openIncidents: 1, falseAlarms: 0, falseAlarmRate: 0,
  avgAcknowledgeSeconds: 120, responseSampleCount: 2, topCameras: [],
  eventsPerDay: [{ date: '2026-12-01', alerts: 0, incidents: 0 }, { date: '2026-12-07', alerts: 3, incidents: 1 }],
  categories: [{ type: 'PPE', count: 3, percent: 75 }, { type: 'Smoke', count: 1, percent: 25 }],
}

afterEach(() => vi.unstubAllGlobals())

it('uses the selected owner department and period in the API query', async () => {
  signIn({ role: 'Owner' })
  const api = mockApi({
    'GET /api/Departments': () => jsonResponse(200, [{ id: 4, name: 'Tank farm' }]),
    'GET /api/Analytics': () => jsonResponse(200, report),
  })
  const user = userEvent.setup()
  render(<MemoryRouter><AnalyticsPage /></MemoryRouter>)
  await screen.findByRole('option', { name: 'Tank farm' })
  await user.selectOptions(screen.getByRole('combobox', { name: 'Department' }), '4')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Period' }), '30')
  await screen.findByRole('region', { name: 'Key safety indicators' })
  expect(api.calls.at(-1)?.route).toBe('GET /api/Analytics?days=30&departmentId=4')
})

it('lets a manager inspect a day and view the incident series independently', async () => {
  signIn({ role: 'Manager' })
  mockApi({ 'GET /api/Analytics': () => jsonResponse(200, report) })
  const user = userEvent.setup()
  render(<MemoryRouter><AnalyticsPage /></MemoryRouter>)
  await user.click(await screen.findByRole('button', { name: '1 Dec, 0 alerts, 0 incidents' }))
  expect(screen.getByRole('button', { name: '1 Dec, 0 alerts, 0 incidents' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(screen.getByRole('button', { name: 'Incidents', exact: true }))
  expect(screen.getByRole('button', { name: '7 Dec, 3 alerts, 1 incident' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText('2m 0s')).toBeVisible()
})
