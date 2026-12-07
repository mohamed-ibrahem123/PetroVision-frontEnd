import { useEffect, useRef, useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { ProfileAvatar } from '../../components/ui/ProfileAvatar'
import { pushToast } from '../../components/ui/toast/toastStore'
import { ApiError } from '../../lib/api/client'
import type { User } from '../auth/api/types'
import type { SettingsOperation } from './SettingsPage'
import { profileApi } from './profileApi'
import styles from './SettingsPage.module.css'

const MAX_BYTES = 4 * 1024 * 1024

interface PhotoSettingsProps {
  user: User
  photoUrl?: string
  busy?: SettingsOperation
  onBusy: (operation?: SettingsOperation) => void
  onSave: (user: User) => void
}

export function ProfilePhotoSettings({ user, photoUrl, busy, onBusy, onSave }: PhotoSettingsProps) {
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File>()
  const [preview, setPreview] = useState<{ file: File; url: string }>()
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      if (image.naturalWidth > 4096 || image.naturalHeight > 4096) {
        setMessage('Choose a photo with dimensions up to 4096 × 4096 pixels.')
        setFile(undefined)
        return
      }
      setPreview({ file, url })
    }
    image.onerror = () => {
      setMessage('This photo could not be read. Choose a different JPEG or PNG.')
      setFile(undefined)
    }
    image.src = url
    return () => {
      image.onload = null
      image.onerror = null
      URL.revokeObjectURL(url)
    }
  }, [file])

  function select(selected?: File) {
    if (!selected) return
    setMessage('')
    if (!['image/jpeg', 'image/png'].includes(selected.type) || selected.size === 0 || selected.size > MAX_BYTES) {
      setMessage('Choose a JPEG or PNG up to 4 MB.')
      setFile(undefined)
      return
    }
    setFile(selected)
  }

  async function save(selected?: File) {
    if (busy) return
    setMessage('')
    onBusy('photo')
    try {
      const result = selected ? await profileApi.uploadPhoto(selected) : await profileApi.removePhoto()
      onSave(result)
      setFile(undefined)
      pushToast({ tone: 'success', title: selected ? 'Profile photo saved' : 'Profile photo removed' })
    } catch (error) {
      setMessage(error instanceof ApiError && error.status !== 413 ? error.message : 'Could not save your photo. Choose a JPEG or PNG up to 4 MB and try again.')
    } finally {
      onBusy()
    }
  }

  const previewUrl = preview?.file === file ? preview?.url : undefined
  return (
    <section aria-labelledby="profile-photo">
      <div className={styles.profileHero}>
        <ProfileAvatar name={user.fullName} src={previewUrl ?? photoUrl} large />
        <p className={styles.displayName} dir="auto">{user.fullName}</p>
        <p className={styles.displayEmail}>{user.email}</p>
      </div>
      <div className={styles.photoTools}>
        <h2 id="profile-photo">Profile photo</h2>
        <p id="profile-photo-help">{file ? 'Only you can see this preview until you save it.' : 'JPEG or PNG, up to 4 MB. Your photo is cropped square.'}</p>
        <input type="file" accept="image/jpeg,image/png" hidden ref={input}
          onChange={event => {
            select(event.target.files?.[0])
            event.target.value = ''
          }} />
        <div className={styles.photoActions}>
          {file ? (
            <>
              <Button type="button" disabled={!previewUrl || !!busy} loading={busy === 'photo'} onClick={() => void save(file)}>Save photo</Button>
              <Button type="button" variant="secondary" disabled={!!busy} onClick={() => { setFile(undefined); setMessage('') }}>Cancel</Button>
            </>
          ) : (
            <>
              <Button type="button" variant="secondary" disabled={!!busy} aria-describedby="profile-photo-help"
                onClick={() => input.current?.click()}>{user.profilePhotoVersion ? 'Change photo' : 'Choose photo'}</Button>
              {user.profilePhotoVersion && <Button type="button" variant="secondary" disabled={!!busy} loading={busy === 'photo'}
                onClick={() => void save()}>Remove photo</Button>}
            </>
          )}
        </div>
        {message && <div className={styles.feedback}><Alert>{message}</Alert></div>}
      </div>
    </section>
  )
}
