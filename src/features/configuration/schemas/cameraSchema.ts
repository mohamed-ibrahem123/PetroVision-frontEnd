import * as z from 'zod'

// Mirrors CreateCameraDto / UpdateCameraDto and StreamUrlRules (PetroVision.BLL), so what the form
// accepts the API accepts, with the same wording.

export const CAMERA_LIMITS = { nameMax: 50, locationMax: 100, urlMax: 500 } as const

export const STREAM_URL_EXAMPLE = 'rtsp://192.168.1.20:554/stream1'
const STREAM_SCHEMES = ['rtsp', 'rtsps', 'rtmp', 'http', 'https']

const parse = (value: string) => {
  try {
    return new URL(value.trim())
  } catch {
    return null
  }
}

/** Undefined when the camera can stream from it, otherwise what is wrong (StreamUrlRules.Problem). */
export function streamUrlProblem(value: string): string | undefined {
  const url = parse(value)
  if (!url || !url.hostname) return `Enter a full stream URL, for example ${STREAM_URL_EXAMPLE}`
  const scheme = url.protocol.slice(0, -1).toLowerCase()
  if (!STREAM_SCHEMES.includes(scheme)) return `Unsupported stream type "${scheme}". Use rtsp, rtsps, rtmp, http or https.`
  return undefined
}

/** CameraService.NormalizeLiveStreamUrl: absolute http(s), or nothing. */
export function liveStreamUrlProblem(value: string): string | undefined {
  if (!value.trim()) return undefined
  const url = parse(value)
  return url && url.hostname && (url.protocol === 'http:' || url.protocol === 'https:')
    ? undefined
    : 'Enter a full http or https address, for example http://ai-engine:8000/api/v1/stream/video'
}

const text = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `Enter the camera's ${label}.`)
    .max(max, `Keep the ${label} to ${max} characters or fewer.`)

export const cameraDetailsSchema = z.object({
  name: text('name', CAMERA_LIMITS.nameMax),
  location: text('location', CAMERA_LIMITS.locationMax),
  streamUrl: z
    .string()
    .trim()
    .min(1, "Enter the camera's stream URL.")
    .max(CAMERA_LIMITS.urlMax, `Keep the stream URL to ${CAMERA_LIMITS.urlMax} characters or fewer.`)
    .superRefine((value, ctx) => {
      const problem = streamUrlProblem(value)
      if (problem) ctx.addIssue({ code: 'custom', message: problem })
    }),
  liveStreamUrl: z
    .string()
    .trim()
    .max(CAMERA_LIMITS.urlMax, `Keep the address to ${CAMERA_LIMITS.urlMax} characters or fewer.`)
    .superRefine((value, ctx) => {
      const problem = liveStreamUrlProblem(value)
      if (problem) ctx.addIssue({ code: 'custom', message: problem })
    }),
})

export type CameraDetailsValues = z.input<typeof cameraDetailsSchema>

/** API field name -> form field, for the API's validation errors (e.g. "StreamUrl"). */
export const detailsFieldFor = (apiField: string): keyof CameraDetailsValues | undefined =>
  (['name', 'location', 'streamUrl', 'liveStreamUrl'] as const).find(f => f.toLowerCase() === apiField.toLowerCase())
