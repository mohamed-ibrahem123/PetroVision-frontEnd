import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { SignUpSubmittedPage } from './SignUpSubmittedPage'

const renderAt = (state?: unknown) => {
  const router = createMemoryRouter(
    [
      { path: '/sign-up/submitted', element: <SignUpSubmittedPage /> },
      { path: '/sign-up', element: <p>sign-up form</p> },
      { path: '/sign-in', element: <p>sign-in form</p> },
    ],
    { initialEntries: [{ pathname: '/sign-up/submitted', state }] },
  )
  render(<RouterProvider router={router} />)
}

describe('SignUpSubmittedPage', () => {
  it("shows the server's message and who approves the request", async () => {
    renderAt({ message: "Sign-up request submitted. Waiting for the owner's approval.", role: 'Manager' })

    expect(screen.getByRole('heading', { name: 'Request submitted' })).toHaveFocus()
    expect(screen.getByText(/waiting for the owner's approval/i)).toBeInTheDocument()
    expect(screen.getByText(/the facility owner reviews your request/i)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /go to sign in/i }))
    expect(screen.getByText('sign-in form')).toBeInTheDocument()
  })

  it('marks every step as complete', () => {
    renderAt({ message: 'ok', role: 'Agent' })
    expect(screen.queryByRole('listitem', { current: 'step' })).not.toBeInTheDocument()
    expect(screen.getAllByText(', completed')).toHaveLength(3)
  })

  it('sends a direct visit back to the sign-up form', () => {
    renderAt(undefined)
    expect(screen.getByText('sign-up form')).toBeInTheDocument()
  })
})
