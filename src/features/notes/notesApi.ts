import { authorizedRequest } from '../../lib/api/authorized'

interface Note {
  id: number
  title: string
  authorId: number
  author: string
  createdAt: string
}

export interface Announcement extends Note {
  message: string
  isPinned: boolean
  seenByMe: boolean
  seenCount: number
  teamSize: number
}

export interface Handover extends Note {
  details: string
  readByMe: boolean
  readBy: string[]
}

export interface ChatMessage {
  id: number
  authorId: number
  author: string
  message: string
  createdAt: string
}

export const notesApi = {
  announcements: (signal: AbortSignal) => authorizedRequest<Announcement[]>('/api/Announcements', { signal }),
  handovers: (signal: AbortSignal) => authorizedRequest<Handover[]>('/api/Handovers', { signal }),
  postAnnouncement: (title: string, message: string, isPinned: boolean) =>
    authorizedRequest<Announcement>('/api/Announcements', { method: 'POST', body: { title, message, isPinned } }),
  postHandover: (title: string, details: string) =>
    authorizedRequest<Handover>('/api/Handovers', { method: 'POST', body: { title, details } }),
  seen: (id: number) => authorizedRequest<Announcement>(`/api/Announcements/${id}/seen`, { method: 'POST' }),
  pin: (id: number, isPinned: boolean) =>
    authorizedRequest<Announcement>(`/api/Announcements/${id}/pin`, { method: 'PATCH', body: { isPinned } }),
  remove: (id: number) => authorizedRequest<void>(`/api/Announcements/${id}`, { method: 'DELETE' }),
  read: (id: number) => authorizedRequest<Handover>(`/api/Handovers/${id}/read`, { method: 'POST' }),
  messages: (signal?: AbortSignal, before?: number) =>
    authorizedRequest<ChatMessage[]>(`/api/TeamChat${before ? `?beforeId=${before}` : ''}`, { signal }),
  send: (message: string, clientId: string) =>
    authorizedRequest<ChatMessage>('/api/TeamChat', { method: 'POST', body: { message, clientId } }),
}
