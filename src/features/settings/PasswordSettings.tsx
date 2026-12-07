import { useState, type SubmitEvent } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { LockIcon } from '../../components/ui/icons'
import { PasswordField } from '../../components/ui/PasswordField'
import { ApiError } from '../../lib/api/client'
import { getSession, renewSession } from '../../lib/auth/session'
import { PasswordRequirements } from '../auth/components/PasswordRequirements'
import { newPassword } from '../auth/schemas/rules'
import type { SettingsOperation } from './SettingsPage'
import { profileApi } from './profileApi'
import styles from './SettingsPage.module.css'

interface PasswordSettingsProps {
  temporary: boolean
  busy?: SettingsOperation
  onBusy: (operation?: SettingsOperation) => void
}

export function PasswordSettings({ temporary, busy, onBusy }: PasswordSettingsProps) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({})
  const [message, setMessage] = useState('')

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setMessage('')

    const parsed = newPassword.safeParse(next)
    const problems = {
      current: current ? undefined : 'Enter your current password.',
      next: parsed.error?.issues[0]?.message ?? (next === current ? 'Choose a different password.' : undefined),
      confirm: confirm === next && confirm ? undefined : 'Confirm your new password.',
    }
    setErrors(problems)
    if (Object.values(problems).some(Boolean)) return

    const sessionToken = getSession()?.token
    onBusy('password')
    try {
      const response = await profileApi.changePassword({ currentPassword: current, newPassword: next })
      if (sessionToken && getSession()?.token === sessionToken) {
        renewSession(response)
        // Reconnect the app with the fresh token after the server revokes the old one.
        window.location.replace('/settings?password=updated')
      }
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Could not change your password. Try again.')
    } finally {
      onBusy()
    }
  }

  return (
    <section className={styles.card} aria-labelledby="account-security">
      <div className={styles.cardHeading}>
        <span className={styles.sectionIcon}><LockIcon /></span>
        <div>
          <h2 id="account-security">Account security</h2>
          <p>Changing your password signs you out of other sessions.</p>
        </div>
      </div>
      {temporary && <Alert tone="warning">Your account is using a temporary password. Choose a new one below.</Alert>}
      <form onSubmit={submit} noValidate>
        <fieldset className={styles.fields} disabled={!!busy}>
          <PasswordField id="security-current" label="Current password" autoComplete="current-password" required
            value={current} error={errors.current} onChange={event => setCurrent(event.target.value)} />
          <div>
            <PasswordField id="security-new" label="New password" autoComplete="new-password" required
              value={next} error={errors.next} describedById="security-requirements"
              onChange={event => setNext(event.target.value)} />
            <PasswordRequirements id="security-requirements" password={next} />
          </div>
          <PasswordField id="security-confirm" label="Confirm new password" autoComplete="new-password" required
            value={confirm} error={errors.confirm} onChange={event => setConfirm(event.target.value)} />
        </fieldset>
        {message && <div className={styles.feedback}><Alert>{message}</Alert></div>}
        <div className={styles.actions}>
          <Button type="submit" disabled={!!busy} loading={busy === 'password'} loadingText="Updating…">Change password</Button>
        </div>
      </form>
    </section>
  )
}
