import { zodResolver } from '@hookform/resolvers/zod'
import { useState, type InputHTMLAttributes, type Ref } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { formatTime } from '../../../lib/format'
import type { Camera, CameraModel } from '../api/types'
import { saveErrorMessage } from '../errors'
import { DETECTION_MODELS, MODEL_LIMITS, MODEL_REQUIRED, modelsInCatalogOrder } from '../models'
import { fromModelsValues, modelsSchema, toModelsValues, type ModelsValues } from '../schemas/modelsSchema'
import { Section } from './Section'
import styles from '../Configuration.module.css'

interface DetectionSectionProps {
  camera: Camera
  canEdit: boolean
  onSave: (models: CameraModel[]) => Promise<Camera>
}

export function DetectionSection({ camera, canEdit, onSave }: DetectionSectionProps) {
  const [failure, setFailure] = useState<string>()
  const [saved, setSaved] = useState(false)
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ModelsValues>({
    resolver: zodResolver(modelsSchema),
    mode: 'onTouched',
    // Someone else's change shows up here, without throwing away what this user has edited.
    values: toModelsValues(modelsInCatalogOrder(camera.models)),
    resetOptions: { keepDirtyValues: true },
  })
  const current = useWatch({ control })
  const hasEnabledModel = DETECTION_MODELS.some(model => current[model.type]?.isEnabled)

  const onValid = async (values: ModelsValues) => {
    setFailure(undefined)
    try {
      const updated = await onSave(fromModelsValues(values))
      reset(toModelsValues(modelsInCatalogOrder(updated.models)))
      setSaved(true)
    } catch (error) {
      setFailure(saveErrorMessage(error, 'save the detection settings'))
    }
  }

  return (
    <Section
      id="detection"
      title="Detection"
      description={
        <>
          <p>What this camera watches for. Each model runs on the AI engine and reports here.</p>
          {!canEdit && <p className={styles.readOnly}>You can see these settings. Changing them needs the Edit model settings permission.</p>}
        </>
      }
    >
      <form onSubmit={event => void handleSubmit(onValid)(event)} noValidate aria-label="Detection models" onChange={() => setSaved(false)}>
        {failure && <Alert>{failure}</Alert>}
        <ul className={styles.models}>
          {DETECTION_MODELS.map(model => {
            const on = current[model.type]?.isEnabled ?? false
            const rowErrors = errors[model.type]
            const field = (name: string) => `model-${model.type}-${name}`
            return (
              <li key={model.type} className={`${styles.model} ${on ? styles.modelOn : ''}`}>
                <label className={styles.switchRow}>
                  <input type="checkbox" role="switch" className={styles.switch} disabled={!canEdit} {...register(`${model.type}.isEnabled`)} />
                  <span>
                    <span className={styles.modelName}>
                      {model.name}
                      {model.pausable && camera.isMuted && camera.mutedUntil && (
                        <span className={styles.pausedTag}>Alerts paused until {formatTime(camera.mutedUntil)}</span>
                      )}
                    </span>
                    <span className={styles.modelText}>{model.description}</span>
                  </span>
                </label>

                {on && (
                  <div className={styles.tuning} role="group" aria-label={`${model.name} tuning`}>
                    <NumberSetting
                      id={field('confidence')}
                      label="Alert from"
                      unit="% confidence"
                      limits={MODEL_LIMITS.confidencePercent}
                      disabled={!canEdit}
                      error={rowErrors?.confidencePercent?.message}
                      {...register(`${model.type}.confidencePercent`, { valueAsNumber: true })}
                    />
                    <NumberSetting
                      id={field('cooldown')}
                      label={model.type === 'Smoke' ? 'After dismissal, quiet for' : 'Then quiet for'}
                      unit="minutes"
                      limits={MODEL_LIMITS.cooldownMinutes}
                      disabled={!canEdit}
                      error={rowErrors?.cooldownMinutes?.message}
                      {...register(`${model.type}.cooldownMinutes`, { valueAsNumber: true })}
                    />
                    <NumberSetting
                      id={field('retention')}
                      label="Keep snapshots"
                      unit="days"
                      limits={MODEL_LIMITS.evidenceRetentionDays}
                      disabled={!canEdit}
                      error={rowErrors?.evidenceRetentionDays?.message}
                      {...register(`${model.type}.evidenceRetentionDays`, { valueAsNumber: true })}
                    />
                  </div>
                )}
              </li>
            )
          })}
        </ul>

        {canEdit && (
          <div className={styles.sectionActions}>
            <Button type="submit" disabled={!isDirty || !hasEnabledModel} aria-describedby={!hasEnabledModel ? 'detection-models-required' : undefined} loading={isSubmitting} loadingText="Saving…">
              Save detection
            </Button>
            {!hasEnabledModel && <span id="detection-models-required" role="status" className={styles.muted}>{MODEL_REQUIRED}</span>}
            {isDirty && (
              <button type="button" className={styles.textButton} onClick={() => reset(toModelsValues(modelsInCatalogOrder(camera.models)))}>
                Discard changes
              </button>
            )}
            <span className={styles.savedNote} role="status">
              {saved && !isDirty ? 'Saved. The AI engine picks it up within about 30 seconds.' : ''}
            </span>
          </div>
        )}
      </form>
    </Section>
  )
}

interface NumberSettingProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string
  label: string
  unit: string
  limits: { min: number; max: number }
  error?: string
}

function NumberSetting({ id, label, unit, limits, error, ref, ...input }: NumberSettingProps & { ref?: Ref<HTMLInputElement> }) {
  return (
    <div className={`${styles.numberSetting} ${error ? styles.numberInvalid : ''}`}>
      <label htmlFor={id} className={styles.numberLabel}>
        {label}
      </label>
      <span className={styles.numberControl}>
        <input
          ref={ref}
          id={id}
          type="number"
          inputMode="numeric"
          min={limits.min}
          max={limits.max}
          step={1}
          className={styles.numberInput}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          {...input}
        />
        <span className={styles.numberUnit}>{unit}</span>
      </span>
      {error && (
        <span id={`${id}-error`} className={styles.numberError}>
          {error}
        </span>
      )}
    </div>
  )
}
