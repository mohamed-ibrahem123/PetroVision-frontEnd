import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, mockApi } from '../../../test/mockApi'
import { loadPendingReset, savePendingReset } from '../passwordResetStore'
import { ResetPasswordPage } from './ResetPasswordPage'

const SENT = 'If the account exists, a 6-digit code was sent to its email. It is valid for 15 minutes.'

function SignInStub() {
  const { state } = useLocation()
  return (
    <p>
      sign in: {state?.notice} / {state?.identifier}
    </p>
  )
}

function renderReset(state?: unknown) {
  const router = createMemoryRouter(
    [
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/forgot-password', element: <p>forgot page</p> },
      { path: '/sign-in', element: <SignInStub /> },
    ],
    { initialEntries: [{ pathname: '/reset-password', state }] },
  )
  render(<RouterProvider router={router} />)
  return userEvent.setup()
}

const code = () => screen.getByLabelText(/verification code/i)
const newPassword = () => screen.getByLabelText(/^new password/i, { selector: 'input' })
const confirm = () => screen.getByLabelText(/confirm new password/i, { selector: 'input' })

async function fill(user: ReturnType<typeof userEvent.setup>, codeValue = '123 456') {
  await user.type(code(), codeValue)
  await user.type(newPassword(), 'N3wPassword')
  await user.type(confirm(), 'N3wPassword')
}

afterEach(() => vi.unstubAllGlobals())

describe('ResetPasswordPage', () => {
  it('sends a direct visit to the forgot-password page', () => {
    renderReset()
    expect(screen.getByText('forgot page')).toBeInTheDocument()
  })

  it('changes the password and returns to sign in with a confirmation', async () => {
    savePendingReset('4710')
    const api = mockApi({
      'POST /api/Auth/reset-password': () => jsonResponse(200, { message: 'Password changed. You can log in with the new password.' }),
    })
    const user = renderReset({ message: SENT })

    expect(screen.getByRole('status')).toHaveTextContent(SENT)
    expect(screen.getByText('4710')).toBeInTheDocument()

    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByText(/sign in: Password changed\. .* \/ 4710/)).toBeInTheDocument()
    expect(api.calls[0].body).toEqual({ identifier: '4710', code: '123456', newPassword: 'N3wPassword' })
    expect(loadPendingReset()).toBeNull()
  })

  it('checks the code and the new password before calling the api', async () => {
    savePendingReset('4710')
    const api = mockApi({})
    const user = renderReset()

    await user.type(code(), '12345')
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByText('The code is 6 digits.')).toBeInTheDocument()
    expect(screen.getByText('Create a password.')).toBeInTheDocument()
    expect(code()).toHaveFocus()
    expect(api.fetchMock).not.toHaveBeenCalled()
  })

  it('puts a wrong or expired code back on the code field', async () => {
    savePendingReset('4710')
    mockApi({ 'POST /api/Auth/reset-password': () => jsonResponse(400, { status: 400, title: 'Bad Request', detail: 'Invalid or expired code.' }) })
    const user = renderReset()

    await fill(user, '000000')
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByText(/wrong or has expired/i)).toBeInTheDocument()
    await waitFor(() => expect(code()).toHaveFocus())
  })

  it('waits a minute before offering a new code', () => {
    savePendingReset('4710')
    mockApi({})
    renderReset()
    expect(screen.getByRole('button', { name: /send a new code in [01]:\d\d/i })).toBeDisabled()
  })

  it('sends a new code and restarts the wait', async () => {
    savePendingReset('4710', Date.now() - 61_000)
    const api = mockApi({ 'POST /api/Auth/forgot-password': () => jsonResponse(200, { message: SENT }) })
    const user = renderReset()

    await user.click(screen.getByRole('button', { name: 'Send a new code' }))

    expect(await screen.findByText(/only the newest code works/i)).toBeInTheDocument()
    expect(api.calls[0].body).toEqual({ identifier: '4710' })
    expect(screen.getByRole('button', { name: /send a new code in/i })).toBeDisabled()
  })
})
