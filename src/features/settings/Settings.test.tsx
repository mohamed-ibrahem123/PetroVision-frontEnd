import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { routes } from '../../app/router'
import { getSession } from '../../lib/auth/session'
import { jsonResponse, mockApi } from '../../test/mockApi'
import { signIn } from '../../test/session'

vi.mock('../../lib/realtime/realtime', () => ({
  acquireRealtimeConnection: () => () => {},
  subscribeToEvents: () => () => {},
  subscribeToStatus: () => () => {},
  getRealtimeStatus: () => 'live',
}))

afterEach(() => vi.unstubAllGlobals())

it('requires confirmation for a changed email and updates the header and session after save', async () => {
  const original = signIn({ role: 'Owner' })
  const updated = { ...original, fullName: 'Mona Ahmed', email: 'mona@example.com' }
  const { calls } = mockApi({
    'GET /api/Auth/me': () => jsonResponse(200, original),
    'PUT /api/Auth/me': () => jsonResponse(200, updated),
  })

  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: ['/settings'] })
  render(<RouterProvider router={router} />)

  const name = await screen.findByRole('textbox', { name: 'Full name' })
  const email = screen.getByRole('textbox', { name: 'Work email' })
  await user.clear(name)
  await user.type(name, updated.fullName)
  await user.clear(email)
  await user.type(email, updated.email)

  const save = screen.getByRole('button', { name: 'Save details' })
  await user.click(save)
  expect(await screen.findByText('Enter your current password.')).toBeInTheDocument()
  expect(calls.some(call => call.route === 'PUT /api/Auth/me')).toBe(false)

  const confirm = screen.getByLabelText(/Current password/, { selector: '#profile-email-password' })
  await user.type(confirm, 'TestPassword123')
  await user.click(save)

  expect(await screen.findByRole('link', { name: 'Account settings for Mona Ahmed' })).toBeInTheDocument()
  expect(getSession()?.user).toEqual(updated)
  expect(calls.find(call => call.route === 'PUT /api/Auth/me')?.body).toEqual({
    fullName: updated.fullName, email: updated.email, currentPassword: 'TestPassword123',
  })
  await waitFor(() => expect(save).toBeDisabled())
  expect(screen.queryByRole('link', { name: /floor plan/i })).not.toBeInTheDocument()
})
