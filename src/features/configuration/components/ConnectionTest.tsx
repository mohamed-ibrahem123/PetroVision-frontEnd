import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { AlertIcon, CheckIcon } from '../../../components/ui/icons'
import { ApiError } from '../../../lib/api/client'
import { camerasApi } from '../api/camerasApi'
import type { ConnectionTestResult } from '../api/types'
import styles from '../Configuration.module.css'

interface ConnectionTestProps {
  /** The stream URL as typed now. A result is shown only while the URL is the one that was tested. */
  url: string
  /** Validates the field first (shows its error); the test runs only for a usable URL. */
  validate: () => Promise<boolean>
  disabled?: boolean
}

type Outcome = { url: string; result: ConnectionTestResult }

/** POST /api/Cameras/test-connection: the PetroVision server opens the stream address (RTSP OPTIONS or TCP). */
export function ConnectionTest({ url, validate, disabled }: ConnectionTestProps) {
  const [testing, setTesting] = useState(false)
  const [outcome, setOutcome] = useState<Outcome>()
  const current = outcome && outcome.url === url.trim() ? outcome.result : undefined

  const run = async () => {
    if (!(await validate())) return
    const tested = url.trim()
    setTesting(true)
    try {
      setOutcome({ url: tested, result: await camerasApi.testConnection(tested) })
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'The test could not run. Try again.'
      setOutcome({ url: tested, result: { success: false, message, latencyMs: null } })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className={styles.connectionTest}>
      <Button type="button" variant="secondary" onClick={() => void run()} loading={testing} loadingText="Testing…" disabled={disabled}>
        Test connection
      </Button>
      <p className={styles.testResult} role="status">
        {current ? (
          <span className={current.success ? styles.testOk : styles.testFailed}>
            {current.success ? <CheckIcon /> : <AlertIcon />}
            {current.success ? `${current.message}${current.latencyMs !== null ? ` (${current.latencyMs} ms)` : ''}` : current.message}
          </span>
        ) : (
          !testing && <span className={styles.muted}>Checks that the camera answers the PetroVision server.</span>
        )}
      </p>
    </div>
  )
}
