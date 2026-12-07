import { useEffect, useState } from 'react'
import type { ApiError } from '../../../lib/api/client'
import { authorizedRequest } from '../../../lib/api/authorized'
import type { Department } from '../api/types'

type State =
  | { status: 'loading'; departments: Department[] }
  | { status: 'ready'; departments: Department[] }
  | { status: 'error'; departments: Department[]; message: string }

/** Loads the owner’s department list, with a retry for when the API is unreachable. */
export function useDepartments() {
  const [state, setState] = useState<State>({ status: 'loading', departments: [] })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    authorizedRequest<Department[]>('/api/Departments', { signal: controller.signal })
      .then(list => {
        if (!controller.signal.aborted) setState({ status: 'ready', departments: list })
      })
      .catch((error: ApiError) => {
        if (controller.signal.aborted) return
        setState({ status: 'error', departments: [], message: error.message })
      })
    return () => controller.abort()
  }, [attempt])

  const retry = () => {
    setState({ status: 'loading', departments: [] })
    setAttempt(a => a + 1)
  }

  return { ...state, retry }
}
