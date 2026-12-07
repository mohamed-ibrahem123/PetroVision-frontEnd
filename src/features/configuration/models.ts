import type { CameraModel, DetectionType } from './api/types'

export interface DetectionModelInfo {
  type: DetectionType
  name: string
  /** What it looks for and what happens when it fires (DetectionService.ApplyAsync). */
  description: string
  /** Only PPE alerts can be paused (MuteRules.PausableTypes). */
  pausable: boolean
}

export const DETECTION_MODELS: readonly DetectionModelInfo[] = [
  { type: 'PPE', name: 'PPE', description: 'People without a hard hat or safety vest. Raises an alert.', pausable: true },
  { type: 'Fall', name: 'Falls', description: 'A person falling. Opens an incident someone must acknowledge.', pausable: false },
  { type: 'Fire', name: 'Fire', description: 'Flames in view. Opens an incident someone must acknowledge.', pausable: false },
  { type: 'Smoke', name: 'Smoke', description: 'Smoke in view, often before flames show. Raises a high alert.', pausable: false },
]

export const MODEL_REQUIRED = 'Select at least one detection model.'

export const modelName = (type: DetectionType) => DETECTION_MODELS.find(m => m.type === type)?.name ?? type

// CameraModelDto: defaults and [Range] limits.
export const MODEL_LIMITS = {
  confidencePercent: { min: 10, max: 100 },
  cooldownMinutes: { min: 0, max: 1440 },
  evidenceRetentionDays: { min: 1, max: 365 },
} as const

/**
 * Starting "Alert from" per model. Fire and smoke: 45 %, where the fire/smoke model's F1 peaks on its
 * validation set (0.94 at 0.46; at 70 % it misses many real flames). The AI engine only counts boxes at or
 * above this value, so it is the camera's real sensitivity. Others: the API's default (CameraModelDto).
 */
const DEFAULT_CONFIDENCE: Partial<Record<DetectionType, number>> = { Fire: 0.45, Smoke: 0.45 }

export const defaultModel = (type: DetectionType, isEnabled = true): CameraModel => ({
  type,
  isEnabled,
  confidenceThreshold: DEFAULT_CONFIDENCE[type] ?? 0.7,
  cooldownMinutes: 2,
  evidenceRetentionDays: 30,
})

/** The camera's settings for every known model, in catalog order; unconfigured ones as defaults, off. */
export const modelsInCatalogOrder = (models: readonly CameraModel[]): CameraModel[] =>
  DETECTION_MODELS.map(info => models.find(m => m.type === info.type) ?? defaultModel(info.type, false))

export const isWatching = (models: readonly CameraModel[], type: DetectionType) => models.some(m => m.type === type && m.isEnabled)
