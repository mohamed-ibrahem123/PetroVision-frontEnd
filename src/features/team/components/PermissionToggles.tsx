import type { Permission } from '../api/types'
import { PERMISSIONS, togglePermission } from '../permissions'
import styles from '../Team.module.css'

interface PermissionTogglesProps {
  value: Permission[]
  onChange: (next: Permission[]) => void
  disabled?: boolean
  /** One column (narrow side panel) instead of two. */
  single?: boolean
}

export function PermissionToggles({ value, onChange, disabled, single }: PermissionTogglesProps) {
  return (
    <div className={`${styles.toggles} ${single ? styles.togglesSingle : ''}`} role="group" aria-label="Permissions">
      {PERMISSIONS.map(({ key, label }) => (
        <label key={key} className={styles.toggle}>
          {label}
          <input
            type="checkbox"
            role="switch"
            className={styles.switch}
            checked={value.includes(key)}
            disabled={disabled}
            onChange={event => onChange(togglePermission(value, key, event.target.checked))}
          />
        </label>
      ))}
    </div>
  )
}
