import { describe, expect, it } from 'vitest'
import { formatDayTime, formatTime, plural } from './format'

describe('formatTime', () => {
  const now = new Date(2026, 11, 5, 23, 0)

  it('shows only the time for today, 24-hour', () => {
    expect(formatTime(new Date(2026, 11, 5, 21, 58), now)).toBe('21:58')
  })

  it('adds the day for other days', () => {
    expect(formatTime(new Date(2026, 11, 3, 8, 5), now)).toBe('3 Dec, 08:05')
  })

  it('copes with a bad value', () => {
    expect(formatTime('not a date', now)).toBe('—')
  })
})

describe('plural', () => {
  it('picks the right form', () => {
    expect(plural(1, 'camera')).toBe('1 camera')
    expect(plural(3, 'camera')).toBe('3 cameras')
    expect(plural(2, 'person', 'people')).toBe('2 people')
  })
})

describe('formatDayTime', () => {
  const now = new Date(2026, 11, 6, 18, 0)
  it('says today and yesterday, and the date further back', () => {
    expect(formatDayTime(new Date(2026, 11, 6, 9, 5), now)).toBe('Today 09:05')
    expect(formatDayTime(new Date(2026, 11, 5, 16, 12), now)).toBe('Yesterday 16:12')
    expect(formatDayTime(new Date(2026, 11, 1, 22, 48), now)).toBe('1 Dec, 22:48')
  })
})
