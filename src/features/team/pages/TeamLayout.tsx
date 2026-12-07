import type { ReactNode } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { getSession } from '../../../lib/auth/session'
import { useDashboard } from '../../dashboard/dashboardStore'
import styles from '../Team.module.css'

export function TeamGate({ children, managerOnly = false, ownerOnly = false }: { children: ReactNode; managerOnly?: boolean; ownerOnly?: boolean }) {
  const user = getSession()?.user
  if (user?.role === 'Owner' && !managerOnly) return children
  if (ownerOnly || user?.role !== 'Manager') {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Management Team</h1>
        <div className={styles.notice}>
          <p>{ownerOnly ? 'Only the facility owner can manage departments and managers.' : 'Only your department manager approves people and manages agents in this workspace.'}</p>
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
  const user = getSession()?.user
  const department = user?.departmentName
  if (user?.role === 'Owner') {
    return (
      <div className={styles.page}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Facility management</h1>
            <p className={styles.subtitle}>Manage departments, assign safety managers and review access requests.</p>
          </div>
        </header>
        <nav className={styles.tabs} aria-label="Facility management">
          <Tab to="/team/departments" label="Departments" />
          <Tab to="/team/managers" label="Managers" />
          <Tab to="/team/sign-ups" label="Account requests" />
        </nav>
        <Outlet />
      </div>
    )
  }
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
