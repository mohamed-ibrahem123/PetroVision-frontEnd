import { useId, useState, type ReactNode, type SubmitEvent } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { errorText } from '../team/useResource'
import styles from './Facility.module.css'

interface Props {
  title: string
  action: string
  danger?: boolean
  disabled?: boolean
  onClose: () => void
  onSubmit: () => Promise<void | false>
  children: (busy: boolean) => ReactNode
}

export function FacilityDialog({ title, action, danger, disabled, onClose, onSubmit, children }: Props) {
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || disabled) return
    setBusy(true)
    setError(undefined)
    try {
      if (await onSubmit() === false) {
        setBusy(false)
        return
      }
      onClose()
    } catch (failure) {
      setError(errorText(failure, 'Could not save your changes. Try again.'))
      setBusy(false)
    }
  }

  return (
    <Dialog title={title} busy={busy} onClose={onClose} actions={
      <>
        <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" form={id} loading={busy} disabled={disabled} variant={danger ? 'danger' : 'primary'}>{action}</Button>
      </>
    }>
      <form id={id} className={styles.form} onSubmit={submit}>
        {error && <Alert>{error}</Alert>}
        {children(busy)}
      </form>
    </Dialog>
  )
}
