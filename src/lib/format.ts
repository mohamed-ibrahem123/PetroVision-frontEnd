// Times are shown in 24-hour format like the design ("22:48"), in the viewer's time zone.
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const dayAndClock = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

const clockSeconds = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })

/** "21:34:51": when a live picture was taken. */
export const formatClock = (date: Date) => clockSeconds.format(date)

/** "22:48" today, "3 Dec, 22:48" on another day. */
export function formatTime(iso: string | Date, now = new Date()): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso
  if (Number.isNaN(date.getTime())) return '—'
  return date.toDateString() === now.toDateString() ? clock.format(date) : dayAndClock.format(date)
}

/** "Today 21:30", "Yesterday 16:12", "3 Dec, 22:48": when a request was sent. */
export function formatDayTime(iso: string | Date, now = new Date()): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso
  if (Number.isNaN(date.getTime())) return '—'
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === now.toDateString()) return `Today ${clock.format(date)}`
  if (date.toDateString() === yesterday.toDateString()) return `Yesterday ${clock.format(date)}`
  return dayAndClock.format(date)
}

/** "1 camera", "3 cameras". */
export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`
