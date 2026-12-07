import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { ROLE_TITLE } from '../../app/shell/navigation'
import { useResource } from '../team/useResource'
import { useAccount } from './accountContext'
import { PasswordSettings } from './PasswordSettings'
import { ProfileDetails } from './ProfileDetails'
import { ProfilePhotoSettings } from './ProfilePhotoSettings'
import { profileApi } from './profileApi'
import styles from './SettingsPage.module.css'

export type SettingsOperation = 'photo' | 'details' | 'password'

export function SettingsPage() {
  const { user, updateUser, photoUrl } = useAccount()
  const [search] = useSearchParams()
  const [operation, setOperation] = useState<SettingsOperation>()
  const profile = useResource(`account:${user.id}`, async signal => {
    const result = await profileApi.get(signal)
    if (!signal.aborted) updateUser(result)
    return result
  })

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <h1>Settings</h1>
        <p>Manage your account, profile photo and sign-in details.</p>
      </header>

      {search.get('password') === 'updated' && <Alert tone="success">Password updated. Other sessions were signed out.</Alert>}

      {profile.status === 'loading' && <p role="status" className={styles.loading}>Loading your account…</p>}
      {profile.status === 'error' && <Alert actionLabel="Try again" onAction={profile.retry}>{profile.error}</Alert>}
      {profile.status === 'ready' && (
        <div className={styles.layout} key={user.id}>
          <aside className={styles.sidebar} aria-label="Account overview">
            <ProfilePhotoSettings user={user} photoUrl={photoUrl} busy={operation} onBusy={setOperation} onSave={updateUser} />
            <dl className={styles.accountMeta}>
              <div><dt>Employee ID</dt><dd>{user.employeeCode}</dd></div>
              <div><dt>Role</dt><dd>{ROLE_TITLE[user.role]}</dd></div>
              {user.departmentName && <div><dt>Department</dt><dd>{user.departmentName}</dd></div>}
            </dl>
          </aside>

          <div className={styles.forms}>
            <ProfileDetails user={user} onSave={updateUser} busy={operation} onBusy={setOperation} />
            <PasswordSettings temporary={user.mustChangePassword} busy={operation} onBusy={setOperation} />
          </div>
        </div>
      )}
    </div>
  )
}
