import type { CameraHealth, DetectionType } from '../../dashboard/api/types'

export type { CameraHealth, DetectionType }

/** One detection model on one camera (PetroVision.BLL/DTOs/Cameras/CameraModelDto.cs). */
export interface CameraModel {
  type: DetectionType
  isEnabled: boolean
  /** 0.1–1: detections below this confidence are ignored. */
  confidenceThreshold: number
  /** 0–1440: the same detection on this camera is not reported again within this time. */
  cooldownMinutes: number
  /** 1–365: how long snapshots are kept. */
  evidenceRetentionDays: number
}

/** CameraDto. streamUrl has its password masked ("***") unless the user may manage cameras. */
export interface Camera {
  id: number
  name: string
  location: string
  streamUrl: string
  health: CameraHealth
  /** PPE alerts paused until mutedUntil. Fire, smoke and falls are never paused. */
  isMuted: boolean
  mutedUntil: string | null
  muteReason: string | null
  lastSeenAt: string | null
  liveStreamUrl: string | null
  hasLiveStream: boolean
  lastFps: number | null
  /** Every configured model, enabled or not. */
  models: CameraModel[]
}

/** UpdateCameraDto. */
export interface CameraDetails {
  name: string
  location: string
  streamUrl: string
  liveStreamUrl: string | null
}

/** CreateCameraDto. */
export interface NewCamera extends CameraDetails {
  models: CameraModel[]
}

/** ConnectionTestResultDto: a failed test is a 200 with success=false and the reason. */
export interface ConnectionTestResult {
  success: boolean
  message: string
  latencyMs: number | null
}

/** MuteCameraDto. */
export type MuteChange = { isMuted: true; durationMinutes: number; reason: string } | { isMuted: false }
