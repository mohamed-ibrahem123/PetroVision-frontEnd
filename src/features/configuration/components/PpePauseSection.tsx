import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { SelectField } from '../../../components/ui/SelectField'
import { TextField } from '../../../components/ui/TextField'
import { formatTime } from '../../../lib/format'
import type { Camera, MuteChange } from '../api/types'
import { saveErrorMessage } from '../errors'
import { isWatching } from '../models'
import { MUTE_DURATIONS, MUTE_REASON, muteSchema, type MuteFormValues, type MuteValues } from '../schemas/muteSchema'
import { Section } from './Section'
import styles from '../Configuration.module.css'

interface PpePauseSectionProps {
  camera: Camera
  canManage: boolean
  onChange: (change: MuteChange) => Promise<Camera>
}

const DURATION_OPTIONS = MUTE_DURATIONS.map(d => ({ value: String(d.minutes), label: d.label }))

/** "in 1 h 20 min" / "in 5 min". */
function remaining(until: string, now = Date.now()) {
  const minutes = Math.max(1, Math.round((Date.parse(until) - now) / 60_000))
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} h${minutes % 60 ? ` ${minutes % 60} min` : ''}` : `${minutes} min`
}

/**
 * Pausing PPE alerts while work that looks like a violation goes on (MuteRules): for a set time,
 * with a reason everyone sees. Fire, smoke and falls are never paused.
 */
export function PpePauseSection({ camera, canManage, onChange }: PpePauseSectionProps) {
  const [failure, setFailure] = useState<string>()
  const [resuming, setResuming] = useState(false)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MuteFormValues, unknown, MuteValues>({
    resolver: zodResolver(muteSchema),
    mode: 'onTouched',
    defaultValues: { durationMinutes: '60', reason: '' },
  })

  const pause = async (values: MuteValues) => {
    setFailure(undefined)
    try {
      await onChange({ isMuted: true, durationMinutes: values.durationMinutes, reason: values.reason })
      reset()
    } catch (error) {
      setFailure(saveErrorMessage(error, 'pause PPE alerts'))
    }
  }

  const resume = async () => {
    setFailure(undefined)
    setResuming(true)
    try {
      await onChange({ isMuted: false })
    } catch (error) {
      setFailure(saveErrorMessage(error, 'resume PPE alerts'))
    } finally {
      setResuming(false)
    }
  }

  const ppeOn = isWatching(camera.models, 'PPE')

  return (
    <Section
      id="pause"
      title="Pause PPE alerts"
      description={<p>For planned work that would look like a violation, such as a crane lift. Fire, smoke and falls keep alerting.</p>}
    >
      {failure && <Alert>{failure}</Alert>}

      {camera.isMuted && camera.mutedUntil ? (
        <div className={styles.pauseActive}>
          <p className={styles.pauseTitle}>
            Paused until {formatTime(camera.mutedUntil)} <span className={styles.muted}>({remaining(camera.mutedUntil)} left)</span>
          </p>
          {camera.muteReason && <p className={styles.pauseReason}>{camera.muteReason}</p>}
          {canManage && (
            <Button type="button" variant="secondary" onClick={() => void resume()} loading={resuming} loadingText="Resuming…">
              Resume PPE alerts now
            </Button>
          )}
        </div>
      ) : !ppeOn ? (
        <p className={styles.muted}>PPE detection is off on this camera, so there is nothing to pause.</p>
      ) : !canManage ? (
        <p className={styles.muted}>PPE alerts are on. Pausing them needs the Manage cameras permission.</p>
      ) : (
        <form className={styles.pauseForm} onSubmit={event => void handleSubmit(pause)(event)} noValidate aria-label="Pause PPE alerts">
          <SelectField
            id="pause-duration"
            label="For"
            placeholder="Choose how long"
            options={DURATION_OPTIONS}
            required
            error={errors.durationMinutes?.message}
            {...register('durationMinutes')}
          />
          <TextField
            id="pause-reason"
            label="Reason"
            placeholder="e.g. Crane lift at gate A, permit 2231"
            maxLength={MUTE_REASON.max}
            required
            hint="Shown to everyone in the department and kept in the activity log."
            error={errors.reason?.message}
            {...register('reason')}
          />
          <div className={styles.sectionActions}>
            <Button type="submit" loading={isSubmitting} loadingText="Pausing…">
              Pause PPE alerts
            </Button>
          </div>
        </form>
      )}
    </Section>
  )
}
