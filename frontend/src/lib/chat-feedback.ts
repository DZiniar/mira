import type { ChatMessageRating } from './chat-threads'

const apiBase = import.meta.env.VITE_API_URL ?? ''

export const chatReportReasons = [
  'incorrect',
  'harmful',
  'outdated',
  'other',
] as const

export type ChatReportReason = (typeof chatReportReasons)[number]

/** Stored metadata of a reply, so its actions know which row to update. */
export type ChatMessageFeedback = {
  messageId?: string
  rating?: ChatMessageRating | null
  reported?: boolean
}

async function send(
  method: 'POST' | 'PUT',
  path: string,
  body: unknown,
): Promise<void> {
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error(`Feedback request failed: ${response.status}`)
  }
}

/** Rates a stored reply. `0` clears the vote. */
export async function rateChatMessage(
  messageId: string,
  rating: ChatMessageRating,
): Promise<void> {
  await send('PUT', `/api/chat/messages/${messageId}/rating`, { rating })
}

/** Sends a report for a stored reply; the last report replaces the previous one. */
export async function reportChatMessage(
  messageId: string,
  reason: ChatReportReason,
  comment?: string,
): Promise<void> {
  await send('POST', `/api/chat/messages/${messageId}/report`, {
    reason,
    ...(comment?.trim() ? { comment: comment.trim() } : {}),
  })
}
