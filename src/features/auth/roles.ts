import type { SignupRole } from './api/types'

export const ROLE_LABEL: Record<SignupRole, string> = {
  Agent: 'Safety Agent',
  Manager: 'Safety Manager',
}

export const ROLE_OPTIONS = (Object.keys(ROLE_LABEL) as SignupRole[]).map(value => ({ value, label: ROLE_LABEL[value] }))

/** Who reviews a sign-up request (AuthService.SignupAsync). */
export const APPROVER: Record<SignupRole, string> = {
  Agent: 'your department manager',
  Manager: 'the facility owner',
}

export const isSignupRole = (value: string): value is SignupRole => value === 'Agent' || value === 'Manager'
