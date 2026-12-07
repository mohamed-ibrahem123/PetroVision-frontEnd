import { expireSession, getSession } from '../auth/session'
import { ApiError, apiRequest, type RequestOptions } from './client'

/** apiRequest with the signed-in user's token. A 401 ends the session (the shell sends the user to sign in). */
export async function authorizedRequest<T>(path: string, options: Omit<RequestOptions, 'token'> = {}): Promise<T> {
  const session = getSession()
  if (!session) {
    expireSession()
    throw new ApiError(401, 'unauthorized', 'Your session has ended. Sign in again.')
  }

  try {
    return await apiRequest<T>(path, { ...options, token: session.token })
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unauthorized' && getSession()?.token === session.token) expireSession()
    throw error
  }
}
