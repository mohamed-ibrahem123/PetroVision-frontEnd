import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { ArrowLeftIcon } from '../../../components/ui/icons'
import { getSession } from '../../../lib/auth/session'
import { canEditModels, canManageCameras, canOpenConfiguration } from '../access'
import { camerasApi } from '../api/camerasApi'
import { AccessNotice } from '../components/AccessNotice'
import { DetailsSection } from '../components/DetailsSection'
import { DetectionSection } from '../components/DetectionSection'
import { HealthStatus } from '../components/HealthStatus'
import { PpePauseSection } from '../components/PpePauseSection'
import { RemoveSection } from '../components/RemoveSection'
import { useCamera } from '../useCameras'
import type { CameraAddedState } from './AddCameraPage'
import styles from '../Configuration.module.css'

export function CameraSettingsPage() {
  const user = getSession()?.user
  const { id } = useParams()
  const cameraId = Number(id)

  if (!canOpenConfiguration(user)) return <AccessNotice need="Camera settings need the Manage cameras or Edit model settings permission." />
  if (!Number.isInteger(cameraId) || cameraId <= 0) return <Missing />
  // A new camera id is a new screen: nothing from the previous camera carries over.
  return <CameraSettings key={cameraId} id={cameraId} />
}

function Missing() {
  return (
    <div className={styles.page}>
      <div className={styles.notice} role="status">
        <h1 className={styles.noticeTitle}>This camera is not here</h1>
        <p>It was removed, or it belongs to another department.</p>
        <Link to="/configuration" className={styles.textLink}>
          Back to all cameras
        </Link>
      </div>
    </div>
  )
}

function CameraSettings({ id }: { id: number }) {
  const user = getSession()?.user
  const navigate = useNavigate()
  const location = useLocation()
  const justAdded = (location.state as Partial<CameraAddedState> | null)?.added === true
  const { state, retry, write, removed, changedElsewhere, acknowledgeChange } = useCamera(id)

  if (state.status === 'missing') return <Missing />

  const back = (
    <Link to="/configuration" className={styles.back}>
      <ArrowLeftIcon /> Configuration
    </Link>
  )

  if (state.status === 'loading') {
    return (
      <div className={styles.page}>
        {back}
        <p className={styles.loading} role="status">
          Loading camera…
        </p>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className={styles.page}>
        {back}
        <Alert actionLabel="Try again" onAction={retry}>
          {state.error}
        </Alert>
      </div>
    )
  }

  const { camera } = state
  const canManage = canManageCameras(user)

  const remove = async () => {
    await camerasApi.remove(camera.id)
    removed()
    navigate('/configuration', { replace: true, state: { removed: camera.name } })
  }

  return (
    <div className={styles.page}>
      {back}
      <header className={styles.cameraHeader}>
        <div>
          <h1 className={styles.title}>{camera.name}</h1>
          <p className={styles.subtitle}>{camera.location}</p>
        </div>
        <HealthStatus camera={camera} />
      </header>

      {justAdded && (
        <Alert tone="success">
          {camera.name} was added. It shows Offline until the AI engine starts reporting from it.
          {!camera.models.some(m => m.isEnabled) && ' Turn on at least one detection model below so it is monitored.'}
        </Alert>
      )}
      {changedElsewhere && (
        <Alert tone="info" actionLabel="Got it" onAction={acknowledgeChange}>
          Someone else just changed this camera. The page shows their changes; anything you had not saved yet is kept, and saving it replaces theirs.
        </Alert>
      )}

      <div className={styles.sections}>
        <DetectionSection camera={camera} canEdit={canEditModels(user)} onSave={models => write(() => camerasApi.updateModels(camera.id, models))} />
        <PpePauseSection camera={camera} canManage={canManage} onChange={change => write(() => camerasApi.setMute(camera.id, change))} />
        <DetailsSection camera={camera} canManage={canManage} onSave={details => write(() => camerasApi.updateDetails(camera.id, details))} />
        {canManage && <RemoveSection camera={camera} onRemove={remove} />}
      </div>
    </div>
  )
}
