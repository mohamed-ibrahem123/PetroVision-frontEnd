import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from './client'

const json = (status: number, body: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const mockFetch = (impl: typeof fetch) => vi.stubGlobal('fetch', vi.fn(impl))

afterEach(() => vi.unstubAllGlobals())

const catchError = async (p: Promise<unknown>) => {
  try {
    await p
  } catch (e) {
    return e as ApiError
  }
  throw new Error('expected the request to fail')
}

describe('apiRequest', () => {
  it('sends JSON with the bearer token and returns the parsed body', async () => {
    mockFetch(async () => json(200, { ok: true }))
    await expect(apiRequest('/api/x', { method: 'POST', body: { a: 1 }, token: 't0k' })).resolves.toEqual({ ok: true })

    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('/api/x')
    expect(init?.body).toBe('{"a":1}')
    expect(init?.headers).toMatchObject({ 'Content-Type': 'application/json', Authorization: 'Bearer t0k' })
  })

  it('maps ASP.NET validation problems to field errors', async () => {
    mockFetch(async () => json(400, { title: 'One or more validation errors occurred.', status: 400, errors: { Email: ['bad email'] } }))
    const error = await catchError(apiRequest('/api/x'))
    expect(error).toBeInstanceOf(ApiError)
    expect(error.kind).toBe('validation')
    expect(error.fieldErrors).toEqual({ Email: ['bad email'] })
  })

  it('keeps the server detail for business errors', async () => {
    mockFetch(async () => json(409, { status: 409, title: 'Conflict', detail: 'Email is already registered.' }))
    const error = await catchError(apiRequest('/api/x'))
    expect(error.kind).toBe('conflict')
    expect(error.message).toBe('Email is already registered.')
  })

  it('uses its own wording for rate limiting and server failures', async () => {
    mockFetch(async () => new Response(null, { status: 429 }))
    expect((await catchError(apiRequest('/api/x'))).message).toMatch(/too many attempts/i)

    mockFetch(async () => json(500, { detail: 'NullReferenceException at ...' }))
    const error = await catchError(apiRequest('/api/x'))
    expect(error.kind).toBe('server')
    expect(error.message).not.toContain('NullReference')
  })

  it('reports network failures as ApiError with status 0', async () => {
    mockFetch(async () => {
      throw new TypeError('Failed to fetch')
    })
    const error = await catchError(apiRequest('/api/x'))
    expect(error.status).toBe(0)
    expect(error.kind).toBe('network')
  })

  it('returns undefined for 204 responses', async () => {
    mockFetch(async () => new Response(null, { status: 204 }))
    await expect(apiRequest('/api/x')).resolves.toBeUndefined()
  })
})
