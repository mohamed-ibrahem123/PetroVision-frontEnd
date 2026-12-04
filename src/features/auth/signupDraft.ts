import { emptySignupForm, type SignupFormValues } from './schemas/signupSchema'

// Keeps the sign-up form across a refresh. Passwords are never written to storage.
const KEY = 'petrovision.signup.draft'
const KEPT = ['fullName', 'email', 'employeeCode', 'role', 'departmentId'] as const

export function loadSignupDraft(): SignupFormValues {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Record<string, unknown> | null
    if (!saved) return emptySignupForm
    const draft = { ...emptySignupForm }
    for (const key of KEPT) if (typeof saved[key] === 'string') draft[key] = saved[key]
    return draft
  } catch {
    return emptySignupForm
  }
}

export function saveSignupDraft(values: Partial<SignupFormValues>) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(Object.fromEntries(KEPT.map(key => [key, values[key] ?? '']))))
  } catch {
    // storage full or blocked (private mode): the draft is a convenience only
  }
}

export function clearSignupDraft() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}
