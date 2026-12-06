import type { ReactNode } from 'react'
import { Alert } from '../../components/ui/Alert'
import { getSession } from '../../lib/auth/session'

export function AlertsAccess({ children }: { children: ReactNode }) {
  if (getSession()?.user.role === 'Owner') return <Alert>Alerts are available to department managers and agents.</Alert>
  return children
}
