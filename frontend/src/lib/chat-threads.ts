import { useEffect, useState, useSyncExternalStore } from 'react'
import type { ChatChartPlacement } from './chat-charts'

export type ChatThreadSummary = {
  id: string
  title: string
  /** Marketplace agent saved with the conversation; `null` for the default. */
  agentId: string | null
  /** Name of a user-built agent; `null` for built-in agents. */
  agentName: string | null
  /** Project the conversation belongs to; `null` for a standalone chat. */
  projectId: string | null
  preview: string
  createdAt: number
  updatedAt: number
  messageCount: number
}

export type ChatMessageRating = -1 | 0 | 1

export type ChatThreadMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  /** Charts attached to an assistant reply, with their place in the text. */
  charts: ChatChartPlacement[]
  /** Thumbs up (1), thumbs down (-1), or not rated yet (`null`). */
  rating: ChatMessageRating | null
  /** Whether the user has already sent a report for this reply. */
  reported: boolean
  createdAt: number
}

export type ChatThreadDetail = ChatThreadSummary & {
  messages: ChatThreadMessage[]
}

const apiBase = import.meta.env.VITE_API_URL ?? ''

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error(`Chat history request failed: ${response.status}`)
  }
  return response.json() as Promise<T>
}

/** Recent conversations of the signed-in user, newest first. */
export async function fetchChatThreads(): Promise<ChatThreadSummary[]> {
  const payload = await request<{ threads: ChatThreadSummary[] }>(
    '/api/chat/threads',
  )
  return payload.threads
}

export async function fetchChatThread(
  threadId: string,
): Promise<ChatThreadDetail> {
  return request<ChatThreadDetail>(`/api/chat/threads/${threadId}`)
}

/**
 * The conversation the next reply belongs to. It lives outside React because
 * the chat model adapter reads it while streaming. `null` starts a new one.
 */
let currentThreadId: string | null = null
const threadListeners = new Set<() => void>()

export function getCurrentThreadId(): string | null {
  return currentThreadId
}

export function setCurrentThreadId(threadId: string | null): void {
  if (threadId === currentThreadId) return
  currentThreadId = threadId
  for (const listener of threadListeners) listener()
}

export function useCurrentChatThreadId(): string | null {
  return useSyncExternalStore(subscribeCurrentThread, getCurrentThreadId)
}

function subscribeCurrentThread(listener: () => void): () => void {
  threadListeners.add(listener)
  return () => {
    threadListeners.delete(listener)
  }
}

/**
 * The recent list lives in the dashboard, while saving happens in the model
 * adapter. A revision counter lets the list refetch when a thread is created
 * or a reply is saved.
 */
let revision = 0
const revisionListeners = new Set<() => void>()

export function notifyChatThreadsChanged(): void {
  revision += 1
  for (const listener of revisionListeners) listener()
}

export function useChatThreadsRevision(): number {
  return useSyncExternalStore(
    subscribeRevision,
    () => revision,
    () => revision,
  )
}

/**
 * The skeleton must stay for at least this long, otherwise a fast local API
 * turns it into a single-frame flash. Only the first load waits: refetches
 * after a new thread keep the previous rows on screen.
 */
export const MIN_LOADING_MS = 420

/**
 * Recent conversations for a component. Every consumer refetches when a
 * thread is created or a reply is saved; the list is small, so a shared cache
 * would add more moving parts than it saves.
 */
export function useChatThreads(): {
  threads: ChatThreadSummary[]
  error: string | null
  /** True only until the first response of the session arrives. */
  loading: boolean
} {
  const currentRevision = useChatThreadsRevision()
  const [threads, setThreads] = useState<ChatThreadSummary[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    let timer: number | undefined
    const startedAt = performance.now()

    const apply = (next: ChatThreadSummary[] | null) => {
      if (cancelled) return
      if (next) {
        setThreads(next)
        setError(null)
      } else {
        setError('Could not load recent conversations.')
      }
      setLoading(false)
    }

    fetchChatThreads().then(
      (next) => {
        if (cancelled) return
        const remaining = MIN_LOADING_MS - (performance.now() - startedAt)
        if (remaining <= 0) {
          apply(next)
          return
        }
        timer = window.setTimeout(() => apply(next), remaining)
      },
      () => apply(null),
    )

    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [currentRevision])

  return { threads, error, loading }
}

function subscribeRevision(listener: () => void): () => void {
  revisionListeners.add(listener)
  return () => {
    revisionListeners.delete(listener)
  }
}

/** Compact timestamp for the recent list: time today, date before that. */
export function formatThreadTime(timestamp: number): string {
  const date = new Date(timestamp)
  const now = new Date()

  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'

  const days = Math.round((now.getTime() - date.getTime()) / 86_400_000)
  if (days < 7) {
    return date.toLocaleDateString(undefined, { weekday: 'short' })
  }
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
}
