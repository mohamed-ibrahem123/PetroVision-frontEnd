import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { TextField } from '../../../components/ui/TextField'
import type { Camera } from '../api/types'
import { saveErrorMessage } from '../errors'
import { Section } from './Section'
import styles from '../Configuration.module.css'

interface RemoveSectionProps {
  camera: Camera
  onRemove: () => Promise<void>
}

/** Removing stops monitoring an area, so it asks for the camera's name, not just a click. */
export function RemoveSection({ camera, onRemove }: RemoveSectionProps) {
  const [confirming, setConfirming] = useState(false)
  const [typed, setTyped] = useState('')
  const [removing, setRemoving] = useState(false)
  const [failure, setFailure] = useState<string>()
  const matches = typed.trim() === camera.name

  const remove = async () => {
    setFailure(undefined)
    setRemoving(true)
    try {
      await onRemove()
    } catch (error) {
      setFailure(saveErrorMessage(error, 'remove the camera'))
      setRemoving(false)
    }
  }

  return (
    <Section
      id="remove"
      title="Remove camera"
      tone="danger"
      description={<p>Stops all monitoring from this camera. Its alerts, incidents and snapshots stay in the history.</p>}
    >
      {failure && <Alert>{failure}</Alert>}
      {!confirming ? (
        <Button type="button" variant="secondary" className={styles.dangerOutline} onClick={() => setConfirming(true)}>
          Remove {camera.name}…
        </Button>
      ) : (
        <form
          className={styles.removeConfirm}
          aria-label={`Remove ${camera.name}`}
          noValidate
          onSubmit={event => {
            event.preventDefault()
            if (matches) void remove()
          }}
        >
          <TextField
            id="remove-confirm"
            label={`Type ${camera.name} to confirm`}
            autoComplete="off"
            autoFocus
            value={typed}
            onChange={event => setTyped(event.target.value)}
          />
          <div className={styles.sectionActions}>
            <Button type="submit" variant="danger" disabled={!matches} loading={removing} loadingText="Removing…">
              Remove camera
            </Button>
            <button
              type="button"
              className={styles.textButton}
              onClick={() => {
                setConfirming(false)
                setTyped('')
              }}
            >
              Keep it
            </button>
          </div>
        </form>
      )}
    </Section>
  )
}
