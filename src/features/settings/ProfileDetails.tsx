import { useState, type SubmitEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { TextField } from '../../components/ui/TextField'
import { PasswordField } from '../../components/ui/PasswordField'
import { UsersIcon } from '../../components/ui/icons'
import { pushToast } from '../../components/ui/toast/toastStore'
import { ApiError } from '../../lib/api/client'
import type { User } from '../auth/api/types'
import { collapseSpaces, email as emailRule, fullName, LIMITS } from '../auth/schemas/rules'
import type { SettingsOperation } from './SettingsPage'
import { profileApi } from './profileApi'
import styles from './SettingsPage.module.css'

interface ProfileDetailsProps {
  user: User
  onSave: (user: User) => void
  busy?: SettingsOperation
  onBusy: (operation?: SettingsOperation) => void
}

type Fields = { name?: string; email?: string; password?: string }

export function ProfileDetails({ user, onSave, busy, onBusy }: ProfileDetailsProps) {
  const [draft, setDraft] = useState<Partial<{ name: string; email: string }>>({})
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Fields>({})
  const [message, setMessage] = useState('')
  const name = draft.name ?? user.fullName
  const email = draft.email ?? user.email
  const emailChanged = email.trim().toLowerCase() !== user.email.toLowerCase()
  const changed = collapseSpaces(name) !== user.fullName || emailChanged

  function reset() {
    setDraft({})
    setPassword('')
    setErrors({})
    setMessage('')
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!changed || busy) return
    setMessage('')

    const parsedName = fullName.safeParse(name)
    const parsedEmail = emailRule.safeParse(email)
    if (!parsedName.success || !parsedEmail.success || (emailChanged && !password)) {
      setErrors({
        name: parsedName.error?.issues[0]?.message,
        email: parsedEmail.error?.issues[0]?.message,
        password: emailChanged && !password ? 'Enter your current password.' : undefined,
      })
      return
    }

    setErrors({})
    onBusy('details')
    try {
      const updated = await profileApi.update({
        fullName: parsedName.data,
        email: parsedEmail.data,
        currentPassword: emailChanged ? password : undefined,
      })
      onSave(updated)
      reset()
      pushToast({ tone: 'success', title: 'Profile details saved' })
    } catch (error) {
      if (error instanceof ApiError && (error.kind === 'conflict' || error.fieldErrors.Email?.length)) {
        setErrors({ email: error.fieldErrors.Email?.[0] ?? error.message })
      } else {
        setMessage(error instanceof ApiError ? error.message : 'Could not save your profile. Try again.')
      }
    } finally {
      onBusy()
    }
  }

  return (
    <section className={styles.card} aria-labelledby="profile-details">
      <div className={styles.cardHeading}>
        <span className={styles.sectionIcon}><UsersIcon /></span>
        <div>
          <h2 id="profile-details">Profile details</h2>
          <p>Your name appears on incidents and team activity. Your work email is used for sign-in and recovery.</p>
        </div>
      </div>
      <form onSubmit={submit} noValidate>
        <fieldset className={styles.fields} disabled={!!busy}>
          <TextField id="profile-name" label="Full name" autoComplete="name" required maxLength={LIMITS.fullNameMax}
            value={name} error={errors.name} onChange={event => setDraft({ ...draft, name: event.target.value })} />
          <TextField id="profile-email" label="Work email" autoComplete="email" type="email" required maxLength={LIMITS.emailMax}
            value={email} error={errors.email} onChange={event => {
              setDraft({ ...draft, email: event.target.value })
              setPassword('')
            }} />
          {emailChanged && <PasswordField id="profile-email-password" label="Current password" autoComplete="current-password"
            hint="Confirm your password to change your sign-in email." value={password} error={errors.password}
            required onChange={event => setPassword(event.target.value)} />}
        </fieldset>
        {message && <div className={styles.feedback}><Alert>{message}</Alert></div>}
        <div className={styles.actions}>
          <Button type="button" variant="secondary" disabled={!changed || !!busy} onClick={reset}>Discard</Button>
          <Button type="submit" disabled={!changed || !!busy} loading={busy === 'details'} loadingText="Saving…">Save details</Button>
        </div>
      </form>
    </section>
  )
}
