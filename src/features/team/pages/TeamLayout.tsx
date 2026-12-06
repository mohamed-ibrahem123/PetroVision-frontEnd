import type { ReactNode } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { PlaceholderPage } from '../../../app/PlaceholderPage'
import { getSession } from '../../../lib/auth/session'
import { useDashboard } from '../../dashboard/dashboardStore'
import styles from '../Team.module.css'

/** Management Team is the department manager's. The owner's "Managers" screen is not built yet. */
export function TeamGate({ children }: { children: ReactNode }) {
  const user = getSession()?.user
  if (user?.role === 'Owner') return <PlaceholderPage title="Managers" />
  if (user?.role !== 'Manager') {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Management Team</h1>
        <div className={styles.notice}>
          <p>Only your department manager approves people and manages agents.</p>
          <Link to="/" className={styles.textLink}>
            Back to the dashboard
          </Link>
        </div>
      </div>
    )
  }
  return children
}

function Tab({ to, label, count }: { to: string; label: string; count?: number }) {
  return (
    <NavLink to={to} className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}>
      {label}
      {count !== undefined && count > 0 && (
        <span className={styles.count} aria-label={`${count} pending`}>
          {count}
        </span>
      )}
    </NavLink>
  )
}

/** Header and tabs; the tab's screen is the outlet. Counters come from the dashboard (Pending only). */
export function TeamLayout() {
  const { data } = useDashboard()
  const department = getSession()?.user.departmentName
  const attention = data?.attention

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Management Team</h1>
          <p className={styles.subtitle}>
            {department ? `${department} · ` : ''}approve people, manage agents and camera requests
          </p>
        </div>
      </header>
      <nav className={styles.tabs} aria-label="Management Team">
        <Tab to="/team/sign-ups" label="Sign-up Requests" count={attention?.pendingSignups} />
        <Tab to="/team/agents" label="Agents" />
        <Tab to="/team/camera-requests" label="Camera Requests" count={attention?.pendingCameraRequests} />
        <Tab to="/team/permissions" label="Permissions" />
      </nav>
      <Outlet />
    </div>
  )
}
