import { createBrowserRouter, Navigate } from 'react-router'
import { NotFoundPage } from './NotFoundPage'

export const routes = [
  { path: '/', element: <Navigate to="/sign-in" replace /> },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter(routes)
