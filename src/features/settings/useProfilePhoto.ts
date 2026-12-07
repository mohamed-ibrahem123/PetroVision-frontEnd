import { useEffect, useState } from 'react'
import type { User } from '../auth/api/types'
import { profileApi } from './profileApi'

export function useProfilePhoto(user: User | undefined) {
  const key = user?.profilePhotoVersion ? `${user.id}:${user.profilePhotoVersion}` : undefined
  const [photo, setPhoto] = useState<{ key: string; url: string }>()

  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    let url: string | undefined

    void profileApi.photo(controller.signal).then(blob => {
      if (controller.signal.aborted) return
      url = URL.createObjectURL(blob)
      setPhoto({ key, url })
    }).catch(() => {
      // The initials remain available when the photo cannot be loaded.
    })

    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [key])

  return photo && photo.key === key ? photo.url : undefined
}
