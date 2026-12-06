import { useId, useState, type ReactNode } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Dialog } from '../../../components/ui/Dialog'
import styles from '../Team.module.css'

// RejectRequestDto: 3 to 500 characters.
const MIN = 3
const MAX = 500

interface ReasonDialogProps {
  title: string
  description: ReactNode
  confirmLabel: string
  onCancel: () => void
  /** Rejects with the trimmed reason; a thrown error is shown in the dialog. */
  onConfirm: (reason: string) => Promise<void>
  errorFor: (error: unknown) => string
}

/** Reject a request: the reason is required because the person reads it (email or My requests). */
export function ReasonDialog({ title, description, confirmLabel, onCancel, onConfirm, errorFor }: ReasonDialogProps) {
  const id = useId()
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string>()
  const trimmed = reason.trim()
  const tooShort = trimmed.length > 0 && trimmed.length < MIN

  const confirm = async () => {
    if (trimmed.length < MIN) return
    setFailure(undefined)
    setSaving(true)
    try {
      await onConfirm(trimmed)
    } catch (error) {
      setFailure(errorFor(error))
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={title}
      onClose={onCancel}
      busy={saving}
      actions={
        <>
          <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button type="button" variant="danger" onClick={() => void confirm()} disabled={trimmed.length < MIN} loading={saving} loadingText="Rejecting…">
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p>{description}</p>
      {failure && <Alert>{failure}</Alert>}
      <div className={styles.reasonField}>
        <label htmlFor={id}>Reason (required)</label>
        <textarea
          id={id}
          value={reason}
          maxLength={MAX}
          placeholder="Why is this request rejected?"
          aria-invalid={tooShort || undefined}
          aria-describedby={tooShort ? `${id}-error` : undefined}
          onChange={event => setReason(event.target.value)}
        />
        {tooShort && (
          <span id={`${id}-error`} className={styles.fieldError}>
            Write at least {MIN} characters.
          </span>
        )}
      </div>
    </Dialog>
  )
}
