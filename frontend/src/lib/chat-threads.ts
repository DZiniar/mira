import { useEffect, useState, useSyncExternalStore } from 'react'

export type ChatThreadSummary = {
  id: string
  title: string
  preview: string
  createdAt: number
  updatedAt: number
  messageCount: number
}

export type ChatThreadMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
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
 * Recent conversations for a component. Every consumer refetches when a
 * thread is created or a reply is saved; the list is small, so a shared cache
 * would add more moving parts than it saves.
 */
export function useChatThreads(): {
  threads: ChatThreadSummary[]
  error: string | null
} {
  const currentRevision = useChatThreadsRevision()
  const [threads, setThreads] = useState<ChatThreadSummary[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    fetchChatThreads().then(
      (next) => {
        if (cancelled) return
        setThreads(next)
        setError(null)
      },
      () => {
        if (!cancelled) {
          setError('Could not load recent conversations.')
        }
      },
    )

    return () => {
      cancelled = true
    }
  }, [currentRevision])

  return { threads, error }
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
