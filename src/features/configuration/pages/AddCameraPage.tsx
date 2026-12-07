import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { ArrowLeftIcon } from '../../../components/ui/icons'
import { ApiError } from '../../../lib/api/client'
import { getSession } from '../../../lib/auth/session'
import { canManageCameras } from '../access'
import { camerasApi } from '../api/camerasApi'
import type { DetectionType } from '../api/types'
import { AccessNotice } from '../components/AccessNotice'
import { CameraFields } from '../components/CameraFields'
import { fieldErrorsOf, saveErrorMessage } from '../errors'
import { DETECTION_MODELS, defaultModel, MODEL_REQUIRED } from '../models'
import { cameraDetailsSchema, detailsFieldFor, type CameraDetailsValues } from '../schemas/cameraSchema'
import styles from '../Configuration.module.css'

export interface CameraAddedState {
  added: true
}

export function AddCameraPage() {
  const user = getSession()?.user
  const navigate = useNavigate()
  const [models, setModels] = useState<DetectionType[]>([])
  const [failure, setFailure] = useState<string>()

  const {
    register,
    control,
    trigger,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<CameraDetailsValues>({
    resolver: zodResolver(cameraDetailsSchema),
    mode: 'onTouched',
    defaultValues: { name: '', location: '', streamUrl: '', liveStreamUrl: '' },
  })

  if (!canManageCameras(user)) return <AccessNotice need="Adding cameras needs the Manage cameras permission." />

  const toggle = (type: DetectionType, on: boolean) => setModels(current => (on ? [...current, type] : current.filter(t => t !== type)))

  const onValid = async (values: CameraDetailsValues) => {
    if (models.length === 0) return

    setFailure(undefined)
    try {
      const camera = await camerasApi.create({
        name: values.name.trim(),
        location: values.location.trim(),
        streamUrl: values.streamUrl.trim(),
        liveStreamUrl: values.liveStreamUrl.trim() || null,
        models: DETECTION_MODELS.filter(m => models.includes(m.type)).map(m => defaultModel(m.type)),
      })
      navigate(`/configuration/cameras/${camera.id}`, { replace: true, state: { added: true } satisfies CameraAddedState })
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'conflict') {
        setError('name', { message: error.message }, { shouldFocus: true })
        return
      }
      const fields = fieldErrorsOf(error, detailsFieldFor)
      if (fields.length) {
        for (const [field, message] of fields) setError(field, { message })
        setFocus(fields[0]![0])
        return
      }
      setFailure(saveErrorMessage(error, 'add the camera'))
    }
  }

  return (
    <div className={styles.page}>
      <Link to="/configuration" className={styles.back}>
        <ArrowLeftIcon /> Configuration
      </Link>
      <header>
        <h1 className={styles.title}>Add a camera</h1>
        <p className={styles.subtitle}>It shows Offline until the AI engine starts reporting from it.</p>
      </header>

      <form className={styles.formCard} onSubmit={event => void handleSubmit(onValid)(event)} noValidate aria-label="Add a camera">
        {failure && <Alert>{failure}</Alert>}

        <CameraFields idPrefix="new-camera" register={register} control={control} trigger={trigger} errors={errors} />

        <fieldset className={styles.modelChoice} aria-describedby="new-camera-models-help">
          <legend className={styles.legend}>What should it watch for?</legend>
          <p id="new-camera-models-help" className={styles.muted}>{MODEL_REQUIRED} You can tune models later.</p>
          <div className={styles.choiceList}>
            {DETECTION_MODELS.map(m => (
              <label key={m.type} className={styles.choice}>
                <input type="checkbox" checked={models.includes(m.type)} onChange={event => toggle(m.type, event.target.checked)} />
                <span>
                  <span className={styles.choiceName}>{m.name}</span>
                  <span className={styles.choiceText}>{m.description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className={styles.formActions}>
          <Button type="submit" disabled={models.length === 0} aria-describedby="new-camera-models-help" loading={isSubmitting} loadingText="Adding…">
            Add camera
          </Button>
          <Link to="/configuration" className={styles.textLink}>
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
