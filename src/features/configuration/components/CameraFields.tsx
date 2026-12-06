import { useWatch, type Control, type FieldErrors, type UseFormRegister, type UseFormTrigger } from 'react-hook-form'
import { TextField } from '../../../components/ui/TextField'
import { CAMERA_LIMITS, STREAM_URL_EXAMPLE, type CameraDetailsValues } from '../schemas/cameraSchema'
import { ConnectionTest } from './ConnectionTest'
import styles from '../Configuration.module.css'

interface CameraFieldsProps {
  idPrefix: string
  register: UseFormRegister<CameraDetailsValues>
  control: Control<CameraDetailsValues>
  trigger: UseFormTrigger<CameraDetailsValues>
  errors: FieldErrors<CameraDetailsValues>
  disabled?: boolean
}

/** Name, location and stream addresses: the same fields when adding and when editing a camera. */
export function CameraFields({ idPrefix, register, control, trigger, errors, disabled }: CameraFieldsProps) {
  const streamUrl = useWatch({ control, name: 'streamUrl' })
  const id = (field: string) => `${idPrefix}-${field}`

  return (
    <div className={styles.fields}>
      <div className={styles.fieldPair}>
        <TextField
          id={id('name')}
          label="Name"
          placeholder="e.g. Cam 6"
          maxLength={CAMERA_LIMITS.nameMax}
          autoComplete="off"
          required
          disabled={disabled}
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          id={id('location')}
          label="Location"
          placeholder="e.g. Gate B, Tank area"
          maxLength={CAMERA_LIMITS.locationMax}
          autoComplete="off"
          required
          disabled={disabled}
          error={errors.location?.message}
          {...register('location')}
        />
      </div>

      <TextField
        id={id('stream-url')}
        label="Stream URL"
        placeholder={STREAM_URL_EXAMPLE}
        maxLength={CAMERA_LIMITS.urlMax}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        inputMode="url"
        required
        disabled={disabled}
        hint="rtsp, rtsps, rtmp, http or https. Include the user and password if the camera asks for them: only people who manage cameras can see it."
        error={errors.streamUrl?.message}
        {...register('streamUrl')}
      />
      <ConnectionTest url={streamUrl} validate={() => trigger('streamUrl')} disabled={disabled} />

      <TextField
        id={id('live-url')}
        label="AI live view (optional)"
        placeholder="http://ai-engine:8000/api/v1/stream/video"
        maxLength={CAMERA_LIMITS.urlMax}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        inputMode="url"
        disabled={disabled}
        hint="Leave empty: Live monitoring shows the AI engine's annotated video of this camera. Fill it only to show another source."
        error={errors.liveStreamUrl?.message}
        {...register('liveStreamUrl')}
      />
    </div>
  )
}
