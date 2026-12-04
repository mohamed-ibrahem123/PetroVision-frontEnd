import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { getSession } from '../lib/auth/session'

/** Sends anonymous visitors to sign in, then back to the page they asked for. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const location = useLocation()
  if (!getSession()) return <Navigate to="/sign-in" replace state={{ from: location.pathname + location.search }} />
  return children
}
