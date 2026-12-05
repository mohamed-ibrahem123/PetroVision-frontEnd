import { getSession } from '../../../lib/auth/session'
import { DashboardPage } from './DashboardPage'
import { OwnerDashboardPage } from './OwnerDashboardPage'

/** "/" : the owner sees every department, managers and agents their own. */
export function HomePage() {
  return getSession()?.user.role === 'Owner' ? <OwnerDashboardPage /> : <DashboardPage />
}
