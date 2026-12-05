import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearToasts, dismissToast, holdToast, MAX_TOASTS, pushToast, releaseToast, useToasts } from './toastStore'
import { renderHook } from '@testing-library/react'

const current = () => renderHook(() => useToasts()).result.current

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  clearToasts()
  vi.useRealTimers()
})

describe('toastStore', () => {
  it('shows the newest first and removes a toast after its time', () => {
    pushToast({ tone: 'info', title: 'First' })
    pushToast({ tone: 'info', title: 'Second', durationMs: 3000 })

    expect(current().map(t => t.title)).toEqual(['Second', 'First'])
    vi.advanceTimersByTime(3000)
    expect(current().map(t => t.title)).toEqual(['First'])
    vi.advanceTimersByTime(5000)
    expect(current()).toEqual([])
  })

  it('keeps toasts without a duration until they are closed', () => {
    const id = pushToast({ tone: 'danger', title: 'Fall detected', durationMs: null })

    vi.advanceTimersByTime(60 * 60_000)
    expect(current()).toHaveLength(1)

    dismissToast(id)
    expect(current()).toEqual([])
  })

  it('merges toasts with the same key into one with a counter', () => {
    pushToast({ key: 'alert:2:PPE', tone: 'warning', title: 'PPE missing', durationMs: 5000 })
    vi.advanceTimersByTime(4000)
    pushToast({ key: 'alert:2:PPE', tone: 'warning', title: 'PPE missing', durationMs: 5000 })

    expect(current()).toHaveLength(1)
    expect(current()[0]!.count).toBe(2)
    vi.advanceTimersByTime(4000)   // the timer started again with the second one
    expect(current()).toHaveLength(1)
  })

  it('never shows more than the limit and keeps toasts that wait to be closed', () => {
    pushToast({ tone: 'danger', title: 'Incident', durationMs: null })
    for (let i = 0; i < MAX_TOASTS + 2; i++) pushToast({ tone: 'info', title: `Info ${i}` })

    expect(current()).toHaveLength(MAX_TOASTS)
    expect(current().map(t => t.title)).toContain('Incident')
  })

  it('stays while held and gets its time back when released', () => {
    const id = pushToast({ tone: 'info', title: 'Held', durationMs: 2000 })
    holdToast(id)
    vi.advanceTimersByTime(10_000)
    expect(current()).toHaveLength(1)

    releaseToast(id)
    vi.advanceTimersByTime(2000)
    expect(current()).toEqual([])
  })

  it('does not count down while the tab is in the background', () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    const setVisibility = (state: DocumentVisibilityState) => {
      visibility.mockReturnValue(state)
      document.dispatchEvent(new Event('visibilitychange'))
    }

    setVisibility('hidden') // the user is in Swagger
    pushToast({ tone: 'warning', title: 'PPE alerts paused' })
    vi.advanceTimersByTime(60_000)
    expect(current().map(t => t.title)).toEqual(['PPE alerts paused'])

    setVisibility('visible') // back: full time from now
    vi.advanceTimersByTime(7_000)
    expect(current()).toHaveLength(1)
    setVisibility('hidden') // away again before it ran out: it waits
    vi.advanceTimersByTime(60_000)
    setVisibility('visible')
    vi.advanceTimersByTime(8_000)
    expect(current()).toEqual([])
    visibility.mockRestore()
  })
})

