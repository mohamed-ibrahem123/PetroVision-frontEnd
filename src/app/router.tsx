import { createBrowserRouter, type RouteObject } from 'react-router'
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage'
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage'
import { SignInPage } from '../features/auth/pages/SignInPage'
import { SignUpPage } from '../features/auth/pages/SignUpPage'
import { SignUpSubmittedPage } from '../features/auth/pages/SignUpSubmittedPage'
import { HomePage } from '../features/dashboard/pages/HomePage'
import { NotFoundPage } from './NotFoundPage'
import { PlaceholderPage } from './PlaceholderPage'
import { RequireAuth } from './RequireAuth'
import { AppShell } from './shell/AppShell'

// Screens from the design that are not built yet. The sidebar and the dashboard already link to them.
const PLANNED: [path: string, title: string][] = [
  ['live-monitoring/*', 'Live monitoring'],
  ['floor-plan', 'Floor plan'],
  ['alerts/*', 'Alerts'],
  ['incidents/*', 'Incidents'],
  ['notes', 'Notes'],
  ['activity', 'Activity'],
  ['team', 'Management team'],
  ['team-log', 'Team log'],
  ['analytics', 'Analytics'],
  ['configuration/*', 'Configuration'],
  ['settings', 'Settings'],
]

export const routes: RouteObject[] = [
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [{ index: true, element: <HomePage /> }, ...PLANNED.map(([path, title]) => ({ path, element: <PlaceholderPage title={title} /> }))],
  },
  { path: '/sign-in', element: <SignInPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/sign-up', element: <SignUpPage /> },
  { path: '/sign-up/submitted', element: <SignUpSubmittedPage /> },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter(routes)
