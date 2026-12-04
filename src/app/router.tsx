import { createBrowserRouter, Navigate } from 'react-router'
import { SignUpPage } from '../features/auth/pages/SignUpPage'
import { NotFoundPage } from './NotFoundPage'

export const routes = [
  { path: '/', element: <Navigate to="/sign-in" replace /> },
  { path: '/sign-up', element: <SignUpPage /> },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter(routes)
