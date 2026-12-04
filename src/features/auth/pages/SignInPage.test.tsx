import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getSession } from '../../../lib/auth/session'
import { jsonResponse, mockApi } from '../../../test/mockApi'
import { SignInPage } from './SignInPage'

const LOGIN_OK = {
  token: 'jwt-token',
  expiresAt: '2999-01-01T00:00:00Z',
  user: { id: 3, fullName: 'Ahmed S.', employeeCode: '4710', email: 'ahmed@petrovision.com', role: 'Agent', departmentId: 1, departmentName: 'Unit 1', mustChangePassword: false, permissions: [] },
}

function renderSignIn(from?: string, extraState?: object) {
  const router = createMemoryRouter(
    [
      { path: '/sign-in', element: <SignInPage /> },
      { path: '/', element: <p>home page</p> },
      { path: '/alerts', element: <p>alerts page</p> },
      { path: '/forgot-password', element: <p>forgot page</p> },
    ],
    { initialEntries: [{ pathname: '/sign-in', state: from || extraState ? { from, ...extraState } : undefined }] },
  )
  render(<RouterProvider router={router} />)
  return userEvent.setup()
}

const identifier = () => screen.getByLabelText(/employee id or email/i)
const password = () => screen.getByLabelText(/^password/i, { selector: 'input' })

afterEach(() => vi.unstubAllGlobals())

describe('SignInPage', () => {
  it('requires both fields before calling the api', async () => {
    const api = mockApi({})
    const user = renderSignIn()

    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Enter your employee ID or email.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(identifier()).toHaveFocus()
    expect(api.fetchMock).not.toHaveBeenCalled()
  })

  it('signs in, keeps the session for this tab only, and opens the requested page', async () => {
    const api = mockApi({ 'POST /api/Auth/login': () => jsonResponse(200, LOGIN_OK) })
    const user = renderSignIn('/alerts')

    await user.type(identifier(), ' 4710 ')
    await user.type(password(), 'Agent@123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('alerts page')).toBeInTheDocument()
    expect(api.calls[0].body).toEqual({ identifier: '4710', password: 'Agent@123' })
    expect(getSession()?.user.fullName).toBe('Ahmed S.')
    expect(sessionStorage.getItem('petrovision.session')).not.toBeNull()
    expect(localStorage.getItem('petrovision.session')).toBeNull()
  })

  it('remembers the session when asked', async () => {
    mockApi({ 'POST /api/Auth/login': () => jsonResponse(200, LOGIN_OK) })
    const user = renderSignIn()

    await user.type(identifier(), 'ahmed@petrovision.com')
    await user.type(password(), 'Agent@123')
    await user.click(screen.getByLabelText(/keep me signed in/i))
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('home page')).toBeInTheDocument()
    expect(localStorage.getItem('petrovision.session')).not.toBeNull()
  })

  it('ignores redirects to other sites', async () => {
    mockApi({ 'POST /api/Auth/login': () => jsonResponse(200, LOGIN_OK) })
    const user = renderSignIn('//evil.example.com')

    await user.type(identifier(), '4710')
    await user.type(password(), 'Agent@123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('home page')).toBeInTheDocument()
  })

  it('clears the password after wrong credentials', async () => {
    mockApi({ 'POST /api/Auth/login': () => jsonResponse(401, { status: 401, title: 'Unauthorized', detail: 'Incorrect employee ID/email or password.' }) })
    const user = renderSignIn()

    await user.type(identifier(), '4710')
    await user.type(password(), 'wrong-pass')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect employee ID/email or password.')
    expect(password()).toHaveValue('')
    await waitFor(() => expect(password()).toHaveFocus())
    expect(identifier()).toHaveValue('4710')
  })

  it('explains why a pending account cannot sign in yet', async () => {
    mockApi({ 'POST /api/Auth/login': () => jsonResponse(403, { status: 403, title: 'Forbidden', detail: "Your account is awaiting your manager's approval." }) })
    const user = renderSignIn()

    await user.type(identifier(), '4710')
    await user.type(password(), 'Agent@123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("Your account is awaiting your manager's approval.")
    expect(password()).toHaveValue('Agent@123')
  })

  it('links to password reset', async () => {
    mockApi({})
    const user = renderSignIn()
    await user.click(screen.getByRole('link', { name: 'Forgot password?' }))
    expect(screen.getByText('forgot page')).toBeInTheDocument()
  })

  it('confirms a password reset and fills in the account', () => {
    mockApi({})
    renderSignIn(undefined, { notice: 'Password changed. You can log in with the new password.', identifier: '4710' })

    expect(screen.getByRole('status')).toHaveTextContent('Password changed.')
    expect(identifier()).toHaveValue('4710')
  })

  it('reports an unreachable server', async () => {
    mockApi({
      'POST /api/Auth/login': () => {
        throw new TypeError('Failed to fetch')
      },
    })
    const user = renderSignIn()

    await user.type(identifier(), '4710')
    await user.type(password(), 'Agent@123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not reach the server/i)
  })
})
