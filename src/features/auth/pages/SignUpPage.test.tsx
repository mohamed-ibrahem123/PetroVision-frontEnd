import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, mockApi } from '../../../test/mockApi'
import { SignUpPage } from './SignUpPage'

function Submitted() {
  const { state } = useLocation()
  return <p>submitted: {state?.message}</p>
}

function renderSignUp() {
  const router = createMemoryRouter(
    [
      { path: '/sign-up', element: <SignUpPage /> },
      { path: '/sign-up/submitted', element: <Submitted /> },
      { path: '/sign-in', element: <p>sign in page</p> },
    ],
    { initialEntries: ['/sign-up'] },
  )
  render(<RouterProvider router={router} />)
  return userEvent.setup()
}

const field = (name: RegExp) => screen.getByLabelText(name, { selector: 'input, select' })

async function fillPersonal(user: ReturnType<typeof userEvent.setup>, overrides: { email?: string; confirm?: string } = {}) {
  await user.type(field(/full name/i), 'Mona Khaled')
  await user.type(field(/employee id/i), 'EMP-4821')
  await user.type(field(/work email/i), overrides.email ?? 'mona@petrovision.com')
  await user.type(field(/^password/i), 'Str0ngPass')
  await user.type(field(/confirm password/i), overrides.confirm ?? 'Str0ngPass')
}

/** Clicks Next and waits until the new step has taken focus (it happens on the next frame). */
async function goNext(user: ReturnType<typeof userEvent.setup>, expectedStep: RegExp) {
  await user.click(screen.getByRole('button', { name: /next/i }))
  await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: expectedStep })).toHaveFocus())
}

afterEach(() => vi.unstubAllGlobals())

describe('SignUpPage', () => {
  it('blocks Next and focuses the first invalid field', async () => {
    mockApi({})
    const user = renderSignUp()

    await user.click(screen.getByRole('button', { name: /next/i }))

    expect(await screen.findByText('Enter your full name.')).toBeInTheDocument()
    expect(screen.getByText('Enter your work email.')).toBeInTheDocument()
    expect(screen.getByText('Create a password.')).toBeInTheDocument()
    expect(field(/full name/i)).toHaveFocus()
    expect(field(/full name/i)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Account details')
  })

  it('validates a field when the user leaves it, then live while they fix it', async () => {
    mockApi({})
    const user = renderSignUp()

    await user.type(field(/work email/i), 'mona@')
    await user.tab()
    expect(await screen.findByText(/enter a valid email/i)).toBeInTheDocument()

    await user.type(field(/work email/i), 'petrovision.com')
    await waitFor(() => expect(screen.queryByText(/enter a valid email/i)).not.toBeInTheDocument())
  })

  it('flags a mismatched confirmation and clears it when the password is fixed', async () => {
    mockApi({})
    const user = renderSignUp()

    await fillPersonal(user, { confirm: 'Str0ngPas' })
    await user.click(screen.getByRole('button', { name: /next/i }))
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument()

    await user.type(field(/confirm password/i), 's')
    await waitFor(() => expect(screen.queryByText('Passwords do not match.')).not.toBeInTheDocument())
  })

  it('submits the normalised request and shows the confirmation', async () => {
    const api = mockApi({
      'POST /api/Auth/signup': () => jsonResponse(200, { message: "Sign-up request submitted. Waiting for your department manager's approval." }),
    })
    const user = renderSignUp()

    await fillPersonal(user, { email: ' Mona@PetroVision.com ' })
    await goNext(user, /review/i)

    const review = screen.getByRole('region', { name: 'Account details' })
    expect(within(review).getByText('EMP-4821')).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.getByText(/your facility will review/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /submit request/i }))

    expect(await screen.findByText(/submitted: Sign-up request submitted/)).toBeInTheDocument()
    expect(api.calls.map(call => call.route)).toEqual(['POST /api/Auth/signup'])
    expect(api.calls[0]?.body).toEqual({
      fullName: 'Mona Khaled',
      email: 'mona@petrovision.com',
      password: 'Str0ngPass',
      employeeCode: 'EMP-4821',
    })
    expect(sessionStorage.getItem('petrovision.signup.draft')).toBeNull()
  })

  it('sends the user back to the field the server rejected', async () => {
    mockApi({
      'POST /api/Auth/signup': () => jsonResponse(409, { status: 409, title: 'Conflict', detail: 'This email is already registered.' }),
    })
    const user = renderSignUp()

    await fillPersonal(user)
    await goNext(user, /review/i)
    await user.click(screen.getByRole('button', { name: /submit request/i }))

    expect(await screen.findByText(/an account with this email already exists/i)).toBeInTheDocument()
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Account details')
    await waitFor(() => expect(field(/work email/i)).toHaveFocus())
  })

  it('shows a banner when the server is rate limiting', async () => {
    mockApi({
      'POST /api/Auth/signup': () => new Response(null, { status: 429 }),
    })
    const user = renderSignUp()

    await fillPersonal(user)
    await goNext(user, /review/i)
    await user.click(screen.getByRole('button', { name: /submit request/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/too many attempts/i)
    expect(await screen.findByRole('button', { name: /submit request/i })).toBeEnabled()
  })

  it('restores the draft after a refresh but never the passwords', async () => {
    sessionStorage.setItem(
      'petrovision.signup.draft',
      JSON.stringify({ fullName: 'Mona Khaled', email: 'mona@petrovision.com', password: 'leaked?', employeeCode: 'EMP-1' }),
    )
    mockApi({})
    const user = renderSignUp()

    expect(field(/full name/i)).toHaveValue('Mona Khaled')
    expect(field(/^password/i)).toHaveValue('')

    await user.type(field(/^password/i), 'Str0ngPass')
    expect(sessionStorage.getItem('petrovision.signup.draft')).not.toContain('Str0ngPass')
  })
})
