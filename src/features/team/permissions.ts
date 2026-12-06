import type { Permission } from './api/types'

/** In the order of the design's permission tables. */
export const PERMISSIONS: { key: Permission; label: string; column: string }[] = [
  { key: 'ManageCameras', label: 'Manage cameras', column: 'Cameras' },
  { key: 'EditFloorPlan', label: 'Edit floor plan', column: 'Floor plan' },
  { key: 'EditModelSettings', label: 'Edit model settings', column: 'Models' },
  { key: 'ReassignIncidents', label: 'Reassign incidents', column: 'Reassign' },
  { key: 'ViewTeamLogs', label: 'View Team Logs', column: 'Team Logs' },
  { key: 'PostAnnouncements', label: 'Post announcements', column: 'Announce' },
]

/** The design's Senior template: runs the shift, but does not change cameras or model settings. */
export const SENIOR_TEMPLATE: Permission[] = ['EditFloorPlan', 'ReassignIncidents', 'ViewTeamLogs', 'PostAnnouncements']

/** Sorted in table order, so two lists compare by their contents. */
export const normalize = (permissions: readonly Permission[]) =>
  PERMISSIONS.map(p => p.key).filter(key => permissions.includes(key))

export const samePermissions = (a: readonly Permission[], b: readonly Permission[]) =>
  normalize(a).join() === normalize(b).join()

export const togglePermission = (permissions: readonly Permission[], key: Permission, on: boolean) =>
  normalize(on ? [...permissions, key] : permissions.filter(p => p !== key))
