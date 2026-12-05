import type { User } from '../auth/api/types'

// Same rules as the API policies (PetroVision.API/Extensions/AuthorizationExtensions.cs):
// managers can do everything; agents only what they were granted.

/** Add, edit, pause and remove cameras (policy ManageCameras). */
export const canManageCameras = (user: User | undefined) =>
  user?.role === 'Manager' || (user?.role === 'Agent' && user.permissions.includes('ManageCameras'))

/** Turn detection models on and off and tune them (policy EditModelSettings). */
export const canEditModels = (user: User | undefined) =>
  user?.role === 'Manager' || (user?.role === 'Agent' && user.permissions.includes('EditModelSettings'))

export const canOpenConfiguration = (user: User | undefined) => canManageCameras(user) || canEditModels(user)
