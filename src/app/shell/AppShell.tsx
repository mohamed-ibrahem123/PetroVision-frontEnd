import { useCallback, useEffect, useReducer, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router'
import logo from '../../assets/brand/logo.png'
import { MailIcon, MenuIcon, SignOutIcon, XIcon } from '../../components/ui/icons'
import { ProfileAvatar } from '../../components/ui/ProfileAvatar'
import { Toaster } from '../../components/ui/toast/Toaster'
import { clearToasts } from '../../components/ui/toast/toastStore'
import { clearMediaToken } from '../../lib/media/mediaToken'
import { IncidentBanner } from '../../features/dashboard/components/IncidentBanner'
import { getDashboardSnapshot, startDashboardUpdates, useDashboard } from '../../features/dashboard/dashboardStore'
import { clearSession, getSession, onSessionExpired, updateSessionProfile } from '../../lib/auth/session'
import type { User } from '../../features/auth/api/types'
import type { AccountContext } from '../../features/settings/accountContext'
import { useProfilePhoto } from '../../features/settings/useProfilePhoto'
import styles from './AppShell.module.css'
import { navigationFor, ROLE_TITLE, type BadgeKey } from './navigation'
import { startRealtimeToasts } from './realtimeToasts'

export function AppShell() {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [, refreshProfile] = useReducer((revision: number) => revision + 1, 0)
  const user = getSession()?.user
  const photoUrl = useProfilePhoto(user)
  const updateUser = useCallback((updated: User) => {
    updateSessionProfile(updated)
    refreshProfile()
  }, [])
  const isStaff = user !== undefined && user.role !== 'Owner'
  const { data } = useDashboard()

  // Token expired or revoked (401 from any call): back to sign in, then to this page again.
  useEffect(
    () => onSessionExpired(() => navigate('/sign-in', { replace: true, state: { from: window.location.pathname } })),
    [navigate],
  )

  // Managers and agents: the department dashboard feeds the badges and the incident banner on every page.
  useEffect(() => (isStaff ? startDashboardUpdates() : undefined), [isStaff])

  // Everyone: a notification for each new alert, incident, camera change... on any page.
  const userId = user?.id
  useEffect(() => {
    if (userId === undefined) return
    const stop = startRealtimeToasts(() => ({ userId, cameras: getDashboardSnapshot()?.cameras }))
    return () => {
      stop()
      clearToasts() // the next user must not see them
      clearMediaToken()
    }
  }, [userId])

  if (!user) return <Navigate to="/sign-in" replace />

  const badges: Record<BadgeKey, { count: number; danger: boolean }> = {
    alerts: { count: data?.activeAlerts ?? 0, danger: false },
    incidents: { count: data?.openIncidents ?? 0, danger: true },
  }

  const signOut = () => {
    clearSession()
    navigate('/sign-in', { replace: true })
  }

  const closeMenu = () => setMenuOpen(false)

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <button
            type="button"
            className={styles.menuButton}
            onClick={() => setMenuOpen(open => !open)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="app-sidebar"
          >
            {menuOpen ? <XIcon /> : <MenuIcon />}
          </button>
          <Link to="/" className={styles.brand} aria-label="PetroVision 360, dashboard">
            <img src={logo} alt="" width={48} height={37} />
            <span>Petro Vision 360</span>
          </Link>
        </div>
        <div className={styles.headerRight}>
          {user.role === 'Manager' && <Link className={styles.inbox} to="/inbox">
            <MailIcon /> <span>Inbox</span>
            {data?.attention && data.attention.pendingSignups + data.attention.pendingCameraRequests > 0 &&
              <span className={styles.inboxCount} aria-label="Pending requests">{data.attention.pendingSignups + data.attention.pendingCameraRequests}</span>}
          </Link>}
          <Link to="/settings" className={styles.user} aria-label={`Account settings for ${user.fullName}`}>
            <ProfileAvatar name={user.fullName} src={photoUrl} />
            <span className={styles.userText}>
              <span className={styles.userName}>{user.fullName}</span>
              <span className={styles.userRole}>
                {ROLE_TITLE[user.role]}
                {user.departmentName ? ` · ${user.departmentName}` : ''}
              </span>
            </span>
          </Link>
        </div>
      </header>

      <div className={styles.banner}>{isStaff && data?.activeIncident && <IncidentBanner incident={data.activeIncident} />}</div>

      {menuOpen && <div className={styles.scrim} onClick={closeMenu} aria-hidden="true" />}
      <nav id="app-sidebar" className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ''}`} aria-label="Main">
        {navigationFor(user).map((section, index) => (
          <div key={section.title ?? index} className={styles.section}>
            {section.title && <h2 className={styles.sectionTitle}>{section.title}</h2>}
            <ul className={styles.navList}>
              {section.items.map(item => {
                const badge = item.badge ? badges[item.badge] : undefined
                const showBadge = badge !== undefined && badge.count > 0
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      onClick={closeMenu}
                      className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
                      aria-label={showBadge ? `${item.label}, ${badge.count} open` : undefined}
                    >
                      {item.icon}
                      <span className={styles.label}>{item.label}</span>
                      {showBadge && (
                        <span className={`${styles.badge} ${badge.danger ? styles.badgeDanger : ''}`} aria-hidden="true">
                          {badge.count > 99 ? '99+' : badge.count}
                        </span>
                      )}
                    </NavLink>
                  </li>
                )
              })}
              {section.title === 'General' && (
                <li>
                  <button type="button" className={`${styles.link} ${styles.signOut}`} onClick={signOut}>
                    <SignOutIcon />
                    <span className={styles.label}>Sign out</span>
                  </button>
                </li>
              )}
            </ul>
          </div>
        ))}
      </nav>

      <main className={styles.main} id="main">
        <Outlet context={{ user, updateUser, photoUrl } satisfies AccountContext} />
      </main>
      <Toaster />
    </div>
  )
}
