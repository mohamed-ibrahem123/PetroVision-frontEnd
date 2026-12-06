import { useState } from 'react'
import { mediaUrl, useMediaToken } from '../../lib/media/mediaToken'
import styles from './Incidents.module.css'

function ProtectedImage({ path }: { path: string }) {
  const token = useMediaToken()
  const [failed, setFailed] = useState<string>()
  const src = token && mediaUrl(path, token)
  if (!src) return <p role="status">Loading snapshot…</p>
  if (failed === src) return <p>Snapshot unavailable. <button className={styles.link} onClick={() => setFailed(undefined)}>Retry</button></p>
  return <img src={src} alt="Camera snapshot captured for this incident" onError={() => setFailed(src)} />
}

export function Evidence({ url }: { url: string | null }) {
  // Only the API's generated paths receive a media token. Externally hosted evidence opens separately.
  if (url && /^\/api\/Evidence\/\d{8}\/cam\d+-[0-9a-f]{32}\.(jpg|png)$/.test(url)) return <ProtectedImage path={url} />
  if (url && /^https?:\/\//i.test(url)) return <a className={styles.link} href={url} target="_blank" rel="noreferrer">Open evidence in a new tab</a>
  return <p>{url ? 'Snapshot unavailable.' : 'No snapshot attached.'}</p>
}
