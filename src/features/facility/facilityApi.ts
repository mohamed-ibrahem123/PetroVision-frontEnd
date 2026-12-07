import { authorizedRequest } from '../../lib/api/authorized'

export interface FacilityDepartment {
  id: number
  name: string
  activeManagers: number
  activeAgents: number
  cameras: number
  canDelete: boolean
}

export interface ManagerDetails {
  fullName: string
  employeeCode: string
  email: string
  departmentId: number | null
}

export interface FacilityManager extends ManagerDetails {
  id: number
  department: string | null
  status: 'Active' | 'Expired'
  lastActiveAt: string | null
  needsPasswordSetup: boolean
}

const departments = '/api/Departments'
const managers = '/api/Managers'

export const facilityApi = {
  departments: (signal: AbortSignal) => authorizedRequest<FacilityDepartment[]>(departments, { signal }),
  saveDepartment: (name: string, id?: number) => authorizedRequest<FacilityDepartment>(
    id === undefined ? departments : departments + '/' + id,
    { method: id === undefined ? 'POST' : 'PUT', body: { name } },
  ),
  deleteDepartment: (id: number) => authorizedRequest<void>(departments + '/' + id, { method: 'DELETE' }),
  managers: (signal: AbortSignal) => authorizedRequest<FacilityManager[]>(managers, { signal }),
  saveManager: (body: ManagerDetails, id?: number) => authorizedRequest<FacilityManager>(
    id === undefined ? managers : managers + '/' + id,
    { method: id === undefined ? 'POST' : 'PUT', body },
  ),
  deactivateManager: (id: number) => authorizedRequest<void>(managers + '/' + id, { method: 'DELETE' }),
  reactivateManager: (id: number) => authorizedRequest<FacilityManager>(managers + '/' + id + '/reactivate', { method: 'POST' }),
}
