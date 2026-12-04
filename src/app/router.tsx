import { createBrowserRouter, Navigate } from 'react-router'
import { SignUpPage } from '../features/auth/pages/SignUpPage'
import { SignUpSubmittedPage } from '../features/auth/pages/SignUpSubmittedPage'
import { NotFoundPage } from './NotFoundPage'

export const routes = [
  { path: '/', element: <Navigate to="/sign-in" replace /> },
  { path: '/sign-up', element: <SignUpPage /> },
  { path: '/sign-up/submitted', element: <SignUpSubmittedPage /> },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter(routes)
