import { useEffect, useState } from 'react'
import type { ApiError } from '../../../lib/api/client'
import { authApi } from '../api/authApi'
import type { Department } from '../api/types'

type State =
  | { status: 'loading'; departments: Department[] }
  | { status: 'ready'; departments: Department[] }
  | { status: 'error'; departments: Department[]; message: string }

/** Loads the public department list, with a retry for when the API is unreachable. */
export function useDepartments() {
  const [state, setState] = useState<State>({ status: 'loading', departments: [] })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    authApi
      .getDepartments(controller.signal)
      .then(list => setState({ status: 'ready', departments: [...list].sort((a, b) => a.name.localeCompare(b.name)) }))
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
