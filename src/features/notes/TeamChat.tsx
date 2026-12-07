import { useEffect, useRef, useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { getSession } from '../../lib/auth/session'
import { formatDayTime } from '../../lib/format'
import { initials } from '../team/text'
import { errorText, useResource } from '../team/useResource'
import { notesApi, type ChatMessage } from './notesApi'
import styles from './Workspace.module.css'

export function TeamChat() {
  const me = getSession()!.user.id
  const feed = useRef<HTMLDivElement>(null)
  const stickToEnd = useRef(true)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState<{ clientId: string; message: string; error: string }>()
  const [older, setOlder] = useState<ChatMessage[]>([])
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [historyEnd, setHistoryEnd] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const resource = useResource('team-chat', notesApi.messages, ['chat'])
  const latest = resource.status === 'ready' ? resource.data : []
  const messages = [...new Map([...older, ...latest].map(message => [message.id, message])).values()].sort((a, b) => a.id - b.id)
  const newestId = messages.at(-1)?.id

  useEffect(() => {
    if (feed.current && stickToEnd.current) feed.current.scrollTop = feed.current.scrollHeight
  }, [newestId])

  async function send() {
    const message = draft.trim()
    if (!message || sending || resource.status !== 'ready') return
    const request = failed?.message === message ? failed.clientId : crypto.randomUUID()
    setSending(true)
    setFailed(undefined)
    try {
      const sent = await notesApi.send(message, request)
      stickToEnd.current = true
      resource.replace([sent, ...resource.data.filter(row => row.id !== sent.id)])
      resource.reload()
      setDraft('')
    } catch (cause) {
      setFailed({ clientId: request, message, error: errorText(cause, 'Could not send the message.') })
    } finally { setSending(false) }
  }

  async function loadOlder() {
    const cursor = messages[0]?.id
    if (!cursor || loadingOlder) return
    setLoadingOlder(true)
    setHistoryError('')
    try {
      const rows = await notesApi.messages(undefined, cursor)
      stickToEnd.current = false
      setOlder([...older, ...rows])
      setHistoryEnd(rows.length < 50)
    } catch (cause) {
      setHistoryError(errorText(cause, 'Could not load older messages.'))
    } finally { setLoadingOlder(false) }
  }

  return <section className={styles.card} aria-label="Department team chat">
    {resource.status === 'loading' && <p className={styles.empty} role="status">Loading messages…</p>}
    {resource.status === 'error' && <Alert actionLabel="Try again" onAction={resource.retry}>{resource.error}</Alert>}
    {resource.status === 'ready' && <>
      {resource.error && <Alert tone="warning" actionLabel="Refresh" onAction={resource.reload}>{resource.error}</Alert>}
      <div ref={feed} className={styles.chatFeed} tabIndex={0} aria-label="Messages" onScroll={event => {
        const box = event.currentTarget
        stickToEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 48
      }}>
        {messages.length === 0 && <p className={styles.empty}>Start a conversation with your department.</p>}
        {latest.length >= 50 && !historyEnd && <Button variant="secondary" loading={loadingOlder}
          onClick={() => void loadOlder()}>Load older messages</Button>}
        {historyError && <Alert>{historyError}</Alert>}
        <ul className={styles.messages} role="log" aria-label="Team messages">
          {messages.map(message => <li key={message.id} className={styles.message}>
            <span className={styles.avatar} aria-hidden="true">{initials(message.author)}</span>
            <div><strong>{message.authorId === me ? 'You' : message.author}</strong>
              <time dateTime={message.createdAt}>{formatDayTime(message.createdAt)}</time>
              <p className={message.authorId === me ? styles.mine : ''}>{message.message}</p></div>
          </li>)}
        </ul>
      </div>
      <form className={styles.chatForm} onSubmit={event => { event.preventDefault(); void send() }}>
        {failed && <Alert>{failed.error}</Alert>}
        <div className={styles.chatControls}>
          <input aria-label="Message" placeholder="Write a message to your department" maxLength={2000}
            disabled={sending} value={draft} onChange={event => setDraft(event.target.value)} />
          <Button type="submit" disabled={!draft.trim()} loading={sending}>
            {failed?.message === draft.trim() ? 'Retry send' : 'Send'}
          </Button>
        </div>
      </form>
    </>}
  </section>
}
