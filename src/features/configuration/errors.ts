import { ApiError } from '../../lib/api/client'

/** The message to show for a failed save. */
export function saveErrorMessage(error: unknown, action: string): string {
  if (!(error instanceof ApiError)) return `Could not ${action}. Try again.`
  if (error.kind === 'forbidden') return `You no longer have permission to ${action}. Ask your manager.`
  if (error.kind === 'notFound') return 'This camera was removed by someone else.'
  return error.message
}

/** The API's field errors ("StreamUrl": [...]) as form fields, for the ones the form has. */
export function fieldErrorsOf<F extends string>(error: unknown, fieldFor: (apiField: string) => F | undefined): [F, string][] {
  if (!(error instanceof ApiError)) return []
  return Object.entries(error.fieldErrors).flatMap(([apiField, messages]) => {
    const field = fieldFor(apiField)
    return field && messages[0] ? [[field, messages[0]] as [F, string]] : []
  })
}
