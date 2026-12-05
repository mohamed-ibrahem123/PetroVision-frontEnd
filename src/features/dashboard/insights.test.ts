import { describe, expect, it } from 'vitest'
import type { Dashboard } from './api/types'
import { alertBreakdown, availability, modelList, safetySummary } from './insights'

const base: Dashboard = {
  departmentName: 'Unit 1',
  setup: { camerasAdded: 4, camerasWithModels: 4, isComplete: true },
  needsSetup: false,
  activeAlerts: 0,
  activeAlertsByLevel: { low: 0, medium: 0, high: 0 },
  openIncidents: 0,
  activeIncident: null,
  camerasOnline: 4,
  camerasTotal: 4,
  modelsRunning: 2,
  modelTypes: ['PPE', 'Fall'],
  latestEvents: [],
  cameras: [],
  attention: null,
}

describe('alertBreakdown', () => {
  it('lists only the levels that have alerts', () => {
    expect(alertBreakdown({ low: 5, medium: 2, high: 0 })).toBe('5 Low · 2 Medium')
    expect(alertBreakdown({ low: 0, medium: 0, high: 1 })).toBe('1 High')
    expect(alertBreakdown({ low: 0, medium: 0, high: 0 })).toBe('All clear')
  })
})

describe('availability', () => {
  it('rounds to a whole percent and handles no cameras', () => {
    expect(availability(7, 10)).toBe(70)
    expect(availability(2, 3)).toBe(67)
    expect(availability(0, 0)).toBe(0)
  })
})

describe('modelList', () => {
  it('joins model names', () => expect(modelList(['PPE', 'Fall', 'Fire'])).toBe('PPE · Fall · Fire'))
})

describe('safetySummary', () => {
  it('says all is well when it is', () => {
    expect(safetySummary(base)).toEqual({ text: 'All systems are healthy and all cameras are online.', tone: 'ok' })
  })

  it('names offline cameras', () => {
    expect(safetySummary({ ...base, camerasOnline: 3 })).toEqual({
      text: 'Monitoring 3 of 4 cameras. 1 camera is offline and should be checked.',
      tone: 'warning',
    })
  })

  it('puts an unacknowledged incident first', () => {
    const incident = { id: 1, kind: 'Incident', title: 'Fall detected', description: 'Cam 3 · Zone B', level: 'INCIDENT', status: 'Active', cameraId: 3, time: '' } as const
    expect(safetySummary({ ...base, activeIncident: incident }).tone).toBe('danger')
  })

  it('warns when nothing is monitored', () => {
    expect(safetySummary({ ...base, camerasOnline: 0 }).tone).toBe('danger')
    expect(safetySummary({ ...base, camerasTotal: 0, camerasOnline: 0 }).text).toBe('No cameras are connected yet.')
  })

  it('says when ppe alerts are paused', () => {
    const muted = { id: 8, name: 'Cam 8', location: 'Pump room', health: 'Online', isMuted: true, mutedUntil: '2026-12-05T19:30:00Z', muteReason: 'Crane lift', lastSeenAt: null, models: ['PPE'] } as const
    const result = safetySummary({ ...base, cameras: [{ ...muted, models: [...muted.models] }] })
    expect(result.text).toBe('Monitoring 4 of 4 cameras. PPE alerts are paused on 1 camera.')
    expect(result.tone).toBe('warning')
  })

  it('counts a paused camera that is offline too', () => {
    const offlineMuted = { id: 1, name: 'Cam 1', location: 'Gate A', health: 'Offline', isMuted: true, mutedUntil: '2026-12-05T17:34:00Z', muteReason: 'Testing mute', lastSeenAt: null, models: ['PPE'] } as const
    const result = safetySummary({ ...base, camerasOnline: 3, cameras: [{ ...offlineMuted, models: [...offlineMuted.models] }] })
    expect(result.text).toBe('Monitoring 3 of 4 cameras. 1 camera is offline and should be checked. PPE alerts are paused on 1 camera.')
  })

  it('mentions alerts waiting for review', () => {
    expect(safetySummary({ ...base, activeAlerts: 2 }).text).toMatch(/2 alerts waiting for review/)
  })
})
