import { Button } from '../../../components/ui/Button'
import styles from '../Team.module.css'

interface UnsavedBarProps {
  saving: boolean
  onCancel: () => void
  onSave: () => void
}

export function UnsavedBar({ saving, onCancel, onSave }: UnsavedBarProps) {
  return (
    <div className={styles.unsaved} role="region" aria-label="Unsaved changes">
      <span>You have unsaved changes.</span>
      <div className={styles.unsavedActions}>
        <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="button" onClick={onSave} loading={saving} loadingText="Saving…">
          Save changes
        </Button>
      </div>
    </div>
  )
}
