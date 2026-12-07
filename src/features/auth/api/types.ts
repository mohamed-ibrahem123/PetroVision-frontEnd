// Mirrors the backend DTOs (PetroVision.BLL/DTOs/Auth). Enums travel as strings (JsonStringEnumConverter).

export type UserRole = 'Manager' | 'Agent' | 'Owner'
/** Roles that can be requested at sign-up; Owner accounts are created by the system. */
export type SignupRole = Exclude<UserRole, 'Owner'>

export interface Department {
  id: number
  name: string
}

export interface SignupRequest {
  fullName: string
  employeeCode: string
  email: string
  password: string
  role: SignupRole
  departmentId: number
}

export interface MessageResponse {
  message: string
}

export interface LoginRequest {
  /** Employee code or email. */
  identifier: string
  password: string
}

export interface User {
  id: number
  fullName: string
  employeeCode: string
  email: string
  role: UserRole
  departmentId: number | null
  departmentName: string | null
  mustChangePassword: boolean
  profilePhotoVersion?: string | null
  permissions: string[]
}

export interface LoginResponse {
  token: string
  expiresAt: string
  user: User
}

export interface ForgotPasswordRequest {
  /** Employee code or email. */
  identifier: string
}

export interface ResetPasswordRequest {
  identifier: string
  /** The 6-digit code from the email. */
  code: string
  newPassword: string
}
