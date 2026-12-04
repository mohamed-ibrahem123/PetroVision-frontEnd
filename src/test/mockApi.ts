import { vi } from 'vitest'

type Handler = (body: unknown) => Response | Promise<Response>

export const jsonResponse = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** Stubs fetch with handlers keyed by "METHOD /path". Unknown routes fail the test loudly. */
export function mockApi(routes: Record<string, Handler>) {
  const calls: { route: string; body: unknown }[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const route = `${init?.method ?? 'GET'} ${String(input)}`
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    calls.push({ route, body })
    const handler = routes[route]
    if (!handler) throw new Error(`Unexpected request: ${route}`)
    return handler(body)
  })
  vi.stubGlobal('fetch', fetchMock)
  return { calls, fetchMock }
}
