import * as z from 'zod'
import type { CameraModel, DetectionType } from '../api/types'
import { DETECTION_MODELS, MODEL_LIMITS, MODEL_REQUIRED } from '../models'

// One row per known model. Confidence is edited as a percent (70) and sent as a fraction (0.7).

const whole = (label: string, { min, max }: { min: number; max: number }, unit: string) =>
  z
    .number({ error: `Enter ${label}.` })
    .int(`${label[0]!.toUpperCase()}${label.slice(1)} must be a whole number.`)
    .min(min, `Use ${min}–${max} ${unit}.`)
    .max(max, `Use ${min}–${max} ${unit}.`)

const modelRow = z.object({
  isEnabled: z.boolean(),
  confidencePercent: whole('a confidence', MODEL_LIMITS.confidencePercent, '%'),
  cooldownMinutes: whole('the minutes', MODEL_LIMITS.cooldownMinutes, 'minutes'),
  evidenceRetentionDays: whole('the days', MODEL_LIMITS.evidenceRetentionDays, 'days'),
})

export const modelsSchema = z.object(
  Object.fromEntries(DETECTION_MODELS.map(m => [m.type, modelRow])) as Record<DetectionType, typeof modelRow>,
).refine(values => Object.values(values).some(model => model.isEnabled), MODEL_REQUIRED)

export type ModelRowValues = z.infer<typeof modelRow>
export type ModelsValues = z.infer<typeof modelsSchema>

export const toModelsValues = (models: CameraModel[]): ModelsValues =>
  Object.fromEntries(
    models.map(m => [
      m.type,
      {
        isEnabled: m.isEnabled,
        confidencePercent: Math.round(m.confidenceThreshold * 100),
        cooldownMinutes: m.cooldownMinutes,
        evidenceRetentionDays: m.evidenceRetentionDays,
      },
    ]),
  ) as ModelsValues

/** Every catalog model is sent (off ones too) so their tuning is kept for when they are turned back on. */
export const fromModelsValues = (values: ModelsValues): CameraModel[] =>
  DETECTION_MODELS.map(({ type }) => ({
    type,
    isEnabled: values[type].isEnabled,
    confidenceThreshold: values[type].confidencePercent / 100,
    cooldownMinutes: values[type].cooldownMinutes,
    evidenceRetentionDays: values[type].evidenceRetentionDays,
  }))
