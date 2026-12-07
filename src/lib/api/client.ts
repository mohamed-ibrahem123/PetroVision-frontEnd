// Thin fetch wrapper for the PetroVision API.
// Every failure becomes an ApiError, whatever shape the server answered with:
//  - ASP.NET validation ProblemDetails  { title, status, errors: { Email: ["..."] } }
//  - the API's own errors               { status, title, detail }
//  - rate limiting (429, empty body), network failures and timeouts.

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''
const TIMEOUT_MS = 15_000

export type ApiErrorKind = 'validation' | 'conflict' | 'unauthorized' | 'forbidden' | 'notFound' | 'rateLimited' | 'server' | 'network' | 'timeout' | 'other'

export class ApiError extends Error {
  readonly status: number
  readonly kind: ApiErrorKind
  /** Field errors keyed by the server's property name (e.g. "Email"). */
  readonly fieldErrors: Record<string, string[]>

  constructor(status: number, kind: ApiErrorKind, message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.kind = kind
    this.fieldErrors = fieldErrors
  }
}

const kindFor = (status: number): ApiErrorKind => {
  if (status === 400 || status === 422) return 'validation'
  if (status === 401) return 'unauthorized'
  if (status === 403) return 'forbidden'
  if (status === 404) return 'notFound'
  if (status === 409) return 'conflict'
  if (status === 429) return 'rateLimited'
  if (status >= 500) return 'server'
  return 'other'
}

const fallbackMessage: Record<ApiErrorKind, string> = {
  validation: 'Some details are not valid. Check the highlighted fields.',
  conflict: 'This conflicts with an existing record.',
  unauthorized: 'Your session has ended. Sign in again.',
  forbidden: 'You do not have access to this.',
  notFound: 'We could not find what you asked for.',
  rateLimited: 'Too many attempts. Wait a minute, then try again.',
  server: 'The server had a problem. Try again in a moment.',
  network: 'We could not reach the server. Check your connection and try again.',
  timeout: 'The server took too long to answer. Try again.',
  other: 'Something went wrong. Try again.',
}

async function toApiError(response: Response): Promise<ApiError> {
  const kind = kindFor(response.status)
  let body: unknown
  try {
    const text = await response.text()
    body = text ? JSON.parse(text) : null
  } catch {
    body = null // not JSON (e.g. a proxy error page)
  }

  const problem = (body ?? {}) as { title?: string; detail?: string; errors?: Record<string, string[]> }
  const fieldErrors = problem.errors && typeof problem.errors === 'object' ? problem.errors : {}
  // 429 and 5xx always get our own wording; server detail is shown for business errors only.
  const message =
    kind === 'rateLimited' || kind === 'server'
      ? fallbackMessage[kind]
      : problem.detail || (Object.keys(fieldErrors).length ? fallbackMessage.validation : fallbackMessage[kind])

  return new ApiError(response.status, kind, message, fieldErrors)
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  token?: string | null
  signal?: AbortSignal
  responseType?: 'blob'
}

export async function apiRequest<T>(path: string, { method = 'GET', body, token, signal, responseType }: RequestOptions = {}): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), TIMEOUT_MS)
  const onAbort = () => controller.abort(signal?.reason)
  signal?.addEventListener('abort', onAbort, { once: true })
  if (signal?.aborted) onAbort()

  const formData = body instanceof FormData
  const headers: Record<string, string> = { Accept: responseType === 'blob' ? 'image/jpeg' : 'application/json' }
  if (body !== undefined && !formData) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: formData ? body : JSON.stringify(body),
      signal: controller.signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error // the caller cancelled: not an error to show
    const timedOut = controller.signal.reason instanceof DOMException && controller.signal.reason.name === 'TimeoutError'
    throw new ApiError(0, timedOut ? 'timeout' : 'network', fallbackMessage[timedOut ? 'timeout' : 'network'])
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }

  if (!response.ok) throw await toApiError(response)
  if (response.status === 204) return undefined as T
  if (responseType === 'blob') return (await response.blob()) as T
  return (await response.json()) as T
}
