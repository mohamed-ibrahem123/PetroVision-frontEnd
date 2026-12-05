import { Alert } from '../../../components/ui/Alert'
import { RefreshIcon } from '../../../components/ui/icons'
import { getSession } from '../../../lib/auth/session'
import { formatTime } from '../../../lib/format'
import type { RealtimeStatus } from '../../../lib/realtime/realtime'
import { CameraHealthCard } from '../components/CameraHealthCard'
import styles from '../components/Dashboard.module.css'
import { LatestEvents } from '../components/LatestEvents'
import { NeedsAttention } from '../components/NeedsAttention'
import { SafetyActivity } from '../components/SafetyActivity'
import { SetupChecklist } from '../components/SetupChecklist'
import { StatCards } from '../components/StatCards'
import { WaitingForSetup } from '../components/WaitingForSetup'
import { loadDashboard, useDashboard, useRealtimeStatus } from '../dashboardStore'

const LIVE_TEXT: Record<RealtimeStatus, { text: string; tone: string }> = {
  live: { text: 'Live', tone: styles.liveOn },
  connecting: { text: 'Connecting…', tone: styles.liveWarn },
  reconnecting: { text: 'Reconnecting…', tone: styles.liveWarn },
  offline: { text: 'Updates every 30 s', tone: '' },
}

/** Manager / Agent dashboard. Data comes from the shared store the app shell keeps up to date. */
export function DashboardPage() {
  const user = getSession()?.user
  const { status, data, error, updatedAt, refreshing } = useDashboard()
  const realtime = useRealtimeStatus()

  if (status === 'error' && !data) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Dashboard</h1>
        <Alert actionLabel="Try again" onAction={() => void loadDashboard()}>
          {error}
        </Alert>
      </div>
    )
  }

  if (!data) return <DashboardSkeleton />

  if (data.needsSetup) {
    return user?.role === 'Manager' ? <SetupChecklist data={data} /> : <WaitingForSetup department={data.departmentName} />
  }

  const isManager = user?.role === 'Manager'
  const canConfigure = isManager || !!user?.permissions.some(p => p === 'ManageCameras' || p === 'EditModelSettings')
  const live = LIVE_TEXT[realtime]

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.subtitle}>{data.departmentName} · live status of your department</p>
        </div>
        <div className={styles.freshness}>
          <span className={`${styles.live} ${live.tone}`} role="status">
            <span className={styles.liveDot} aria-hidden="true" />
            {live.text}
          </span>
          {updatedAt && (
            <span>
              Last updated <strong>{formatTime(new Date(updatedAt))}</strong>
            </span>
          )}
          <button
            type="button"
            className={styles.refresh}
            onClick={() => void loadDashboard()}
            disabled={refreshing}
            aria-label="Refresh the dashboard"
          >
            <RefreshIcon />
          </button>
        </div>
      </header>

      {error && (
        <Alert tone="warning" actionLabel="Try again" onAction={() => void loadDashboard()}>
          Could not refresh: {error} The numbers below are from {updatedAt ? formatTime(new Date(updatedAt)) : 'earlier'}.
        </Alert>
      )}

      <StatCards data={data} canConfigure={canConfigure} />

      <div className={styles.grid}>
        <LatestEvents events={data.latestEvents} />
        <CameraHealthCard cameras={data.cameras} />
        <SafetyActivity data={data} wide={!isManager} />
        {isManager && <NeedsAttention data={data} />}
      </div>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className={styles.page} aria-busy="true" aria-label="Loading the dashboard">
      <div className={styles.skeleton} style={{ height: 64, maxWidth: 420 }} />
      <div className={styles.stats}>
        {[0, 1, 2, 3].map(i => (
          <div key={i} className={styles.skeleton} style={{ height: 166 }} />
        ))}
      </div>
      <div className={styles.grid}>
        <div className={styles.skeleton} style={{ height: 380 }} />
        <div className={styles.skeleton} style={{ height: 380 }} />
      </div>
    </div>
  )
}
