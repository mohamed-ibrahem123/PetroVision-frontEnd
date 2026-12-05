import * as z from 'zod'

// MuteRules (PetroVision.BLL/Rules/MuteRules.cs): 15 minutes to 12 hours, with a reason of 3–200 characters.

export const MUTE_DURATIONS = [
  { minutes: 15, label: '15 minutes' },
  { minutes: 30, label: '30 minutes' },
  { minutes: 60, label: '1 hour' },
  { minutes: 120, label: '2 hours' },
  { minutes: 240, label: '4 hours' },
  { minutes: 480, label: '8 hours' },
  { minutes: 720, label: '12 hours' },
] as const

export const MUTE_REASON = { min: 3, max: 200 } as const

export const muteSchema = z.object({
  durationMinutes: z
    .string()
    .refine(v => MUTE_DURATIONS.some(d => String(d.minutes) === v), 'Choose how long to pause.')
    .transform(Number),
  reason: z
    .string()
    .trim()
    .min(MUTE_REASON.min, 'Say why, so the team knows (at least 3 characters).')
    .max(MUTE_REASON.max, `Keep the reason to ${MUTE_REASON.max} characters or fewer.`),
})

export type MuteFormValues = z.input<typeof muteSchema>
export type MuteValues = z.output<typeof muteSchema>
