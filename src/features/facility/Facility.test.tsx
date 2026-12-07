import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/router'
import { jsonResponse, mockApi } from '../../test/mockApi'
import { signIn } from '../../test/session'

vi.mock('../../lib/realtime/realtime', () => ({
  acquireRealtimeConnection: () => () => {},
  subscribeToEvents: () => () => {},
  subscribeToStatus: () => () => {},
  getRealtimeStatus: () => 'live',
}))

afterEach(() => vi.unstubAllGlobals())

const department = (id: number, name: string) => ({ id, name, activeManagers: 0, activeAgents: 0, cameras: 0, canDelete: true })
const units = [department(10, 'Process'), department(11, 'Maintenance')]

function renderAt(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />)
  return userEvent.setup()
}

describe('Facility owner management', () => {
  it('renames an empty department and confirms deletion', async () => {
    signIn({ role: 'Owner' })
    const { calls } = mockApi({
      'GET /api/Departments': () => jsonResponse(200, units),
      'PUT /api/Departments/10': body => jsonResponse(200, { ...units[0], ...(body as { name: string }) }),
      'DELETE /api/Departments/10': () => jsonResponse(204),
    })
    const user = renderAt('/team/departments')
    await user.click(await screen.findByRole('button', { name: 'Rename Process' }))
    const rename = screen.getByRole('dialog', { name: 'Rename department' })
    const name = within(rename).getByLabelText(/Department name/)
    await user.clear(name)
    await user.type(name, 'Processing')
    await user.click(within(rename).getByRole('button', { name: 'Save name' }))

    await user.click(await screen.findByRole('button', { name: 'Delete Processing' }))
    const confirmation = screen.getByRole('dialog', { name: 'Delete department?' })
    await user.click(within(confirmation).getByRole('button', { name: 'Delete department' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Processing' })).not.toBeInTheDocument())
    expect(calls.some(call => call.route === 'DELETE /api/Departments/10')).toBe(true)
  })

  it('assigns a manager to the chosen department', async () => {
    signIn({ role: 'Owner' })
    const manager = { id: 7, fullName: 'Mona Adel', employeeCode: 'M-6001', email: 'mona@example.test',
      departmentId: 10, department: 'Process', status: 'Active', lastActiveAt: null, needsPasswordSetup: false }
    const { calls } = mockApi({
      'GET /api/Departments': () => jsonResponse(200, units),
      'GET /api/Managers': () => jsonResponse(200, [manager]),
      'PUT /api/Managers/7': () => jsonResponse(200, { ...manager, departmentId: 11, department: 'Maintenance' }),
    })
    const user = renderAt('/team/managers')
    await user.click(await screen.findByRole('button', { name: 'Edit Mona Adel' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit manager' })
    await user.selectOptions(within(dialog).getByRole('combobox', { name: /Department/ }), '11')
    expect(within(dialog).getByRole('alert')).toHaveTextContent('ends their current sessions')
    await user.click(within(dialog).getByRole('button', { name: 'Save manager' }))
    const row = await screen.findByRole('row', { name: /Mona Adel.*Maintenance/ })
    expect(row).toBeInTheDocument()
    expect(calls.find(call => call.route === 'PUT /api/Managers/7')?.body).toMatchObject({ departmentId: 11 })
  })

  it('blocks the facility workspace for a manager', async () => {
    signIn({ role: 'Manager' })
    const { calls } = mockApi({})
    renderAt('/team/managers')
    expect(await screen.findByText(/Only the facility owner/)).toBeInTheDocument()
    expect(calls.some(call => call.route === 'GET /api/Managers')).toBe(false)
  })
})
