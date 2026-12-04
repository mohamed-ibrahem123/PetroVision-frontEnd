import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, mockApi } from '../../../test/mockApi'
import { loadPendingReset } from '../passwordResetStore'
import { ForgotPasswordPage } from './ForgotPasswordPage'

const SENT = 'If the account exists, a 6-digit code was sent to its email. It is valid for 15 minutes.'

function ResetStub() {
  const { state } = useLocation()
  return <p>reset page: {state?.message}</p>
}

function renderForgot(state?: unknown) {
  const router = createMemoryRouter(
    [
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetStub /> },
    ],
    { initialEntries: [{ pathname: '/forgot-password', state }] },
  )
  render(<RouterProvider router={router} />)
  return userEvent.setup()
}

const identifier = () => screen.getByLabelText(/employee id or email/i)

afterEach(() => vi.unstubAllGlobals())

describe('ForgotPasswordPage', () => {
  it('keeps what the user typed on the sign-in page', () => {
    mockApi({})
    renderForgot({ identifier: 'ahmed@petrovision.com' })
    expect(identifier()).toHaveValue('ahmed@petrovision.com')
  })

  it('requires an identifier', async () => {
    const api = mockApi({})
    const user = renderForgot()

    await user.click(screen.getByRole('button', { name: 'Send code' }))

    expect(await screen.findByText('Enter your employee ID or email.')).toBeInTheDocument()
    expect(api.fetchMock).not.toHaveBeenCalled()
  })

  it('requests a code and moves on to the reset step', async () => {
    const api = mockApi({ 'POST /api/Auth/forgot-password': () => jsonResponse(200, { message: SENT }) })
    const user = renderForgot()

    await user.type(identifier(), '  4710 ')
    await user.click(screen.getByRole('button', { name: 'Send code' }))

    expect(await screen.findByText(`reset page: ${SENT}`)).toBeInTheDocument()
    expect(api.calls[0].body).toEqual({ identifier: '4710' })
    expect(loadPendingReset()?.identifier).toBe('4710')
  })

  it('explains rate limiting', async () => {
    mockApi({ 'POST /api/Auth/forgot-password': () => new Response(null, { status: 429 }) })
    const user = renderForgot()

    await user.type(identifier(), '4710')
    await user.click(screen.getByRole('button', { name: 'Send code' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/too many attempts/i)
    expect(loadPendingReset()).toBeNull()
  })
})
