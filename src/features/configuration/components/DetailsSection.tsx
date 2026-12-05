import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { ApiError } from '../../../lib/api/client'
import type { Camera, CameraDetails } from '../api/types'
import { fieldErrorsOf, saveErrorMessage } from '../errors'
import { cameraDetailsSchema, detailsFieldFor, type CameraDetailsValues } from '../schemas/cameraSchema'
import { CameraFields } from './CameraFields'
import { Section } from './Section'
import styles from '../Configuration.module.css'

interface DetailsSectionProps {
  camera: Camera
  canManage: boolean
  onSave: (details: CameraDetails) => Promise<Camera>
}

const valuesOf = (camera: Camera): CameraDetailsValues => ({
  name: camera.name,
  location: camera.location,
  streamUrl: camera.streamUrl,
  liveStreamUrl: camera.liveStreamUrl ?? '',
})

export function DetailsSection({ camera, canManage, onSave }: DetailsSectionProps) {
  const [failure, setFailure] = useState<string>()
  const [saved, setSaved] = useState(false)
  const {
    register,
    control,
    trigger,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<CameraDetailsValues>({
    resolver: zodResolver(cameraDetailsSchema),
    mode: 'onTouched',
    values: valuesOf(camera),
    resetOptions: { keepDirtyValues: true },
  })

  if (!canManage) {
    return (
      <Section id="details" title="Camera" description={<p>Changing these needs the Manage cameras permission.</p>}>
        <dl className={styles.facts}>
          <dt>Name</dt>
          <dd>{camera.name}</dd>
          <dt>Location</dt>
          <dd>{camera.location}</dd>
          <dt>Stream URL</dt>
          <dd className={styles.mono}>{camera.streamUrl || '—'}</dd>
          <dt>AI live view</dt>
          <dd>{camera.hasLiveStream ? 'Set' : 'None'}</dd>
        </dl>
      </Section>
    )
  }

  const onValid = async (values: CameraDetailsValues) => {
    setFailure(undefined)
    try {
      const updated = await onSave({
        name: values.name.trim(),
        location: values.location.trim(),
        streamUrl: values.streamUrl.trim(),
        liveStreamUrl: values.liveStreamUrl.trim() || null,
      })
      reset(valuesOf(updated))
      setSaved(true)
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
      setFailure(saveErrorMessage(error, 'save the camera'))
    }
  }

  return (
    <Section id="details" title="Camera" description={<p>Its name and place as everyone sees them, and where it streams from.</p>}>
      <form onSubmit={event => void handleSubmit(onValid)(event)} noValidate aria-label="Camera details" onChange={() => setSaved(false)}>
        {failure && <Alert>{failure}</Alert>}
        <CameraFields idPrefix="camera" register={register} control={control} trigger={trigger} errors={errors} />
        <div className={styles.sectionActions}>
          <Button type="submit" disabled={!isDirty} loading={isSubmitting} loadingText="Saving…">
            Save camera
          </Button>
          {isDirty && (
            <button type="button" className={styles.textButton} onClick={() => reset(valuesOf(camera))}>
              Discard changes
            </button>
          )}
          <span className={styles.savedNote} role="status">
            {saved && !isDirty ? 'Saved.' : ''}
          </span>
        </div>
      </form>
    </Section>
  )
}
