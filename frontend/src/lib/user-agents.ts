import { useEffect, useState, useSyncExternalStore } from 'react'
import type { AgentIconId } from './agent-icons'
import type { AgentToolId } from './agent-tools'

const apiBase = import.meta.env.VITE_API_URL ?? ''

export type UserAgent = {
  id: string
  name: string
  description: string
  icon: AgentIconId
  systemPrompt: string
  tools: AgentToolId[]
  starters: string[]
  createdAt: number
  updatedAt: number
  archived: boolean
}

export type UserAgentInput = {
  name: string
  description: string
  icon: AgentIconId
  systemPrompt: string
  tools: AgentToolId[]
  starters: string[]
}

/** Mirrors the limits in `backend/user-agent-store.ts`. */
export const userAgentLimits = {
  maxActive: 12,
  nameMin: 2,
  nameMax: 40,
  descriptionMax: 200,
  promptMin: 20,
  promptMax: 8000,
  toolsMin: 1,
  toolsMax: 6,
  startersMax: 4,
  starterMin: 3,
  starterMax: 120,
} as const

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    credentials: 'include',
    ...init,
  })

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: unknown
    } | null
    throw new Error(
      typeof payload?.error === 'string' && payload.error.trim()
        ? payload.error
        : `Agent request failed: ${response.status}`,
    )
  }
  return response.json() as Promise<T>
}

export async function fetchUserAgents(): Promise<UserAgent[]> {
  const payload = await request<{ agents: UserAgent[] }>('/api/agents')
  return payload.agents
}

export async function createUserAgent(input: UserAgentInput): Promise<UserAgent> {
  return request<UserAgent>('/api/agents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export async function updateUserAgent(
  id: string,
  input: Partial<UserAgentInput>,
): Promise<UserAgent> {
  return request<UserAgent>(`/api/agents/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export async function archiveUserAgent(id: string): Promise<void> {
  await request<{ archived: boolean }>(`/api/agents/${id}`, {
    method: 'DELETE',
  })
}

/**
 * The marketplace and the chat read the same list, so mutations bump a shared
 * revision and every mounted consumer refetches.
 */
let revision = 0
const listeners = new Set<() => void>()

export function notifyUserAgentsChanged(): void {
  revision += 1
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useUserAgents(): {
  agents: UserAgent[]
  loading: boolean
  error: string | null
} {
  const currentRevision = useSyncExternalStore(subscribe, () => revision)
  const [agents, setAgents] = useState<UserAgent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    fetchUserAgents().then(
      (next) => {
        if (cancelled) return
        setAgents(next)
        setError(null)
        setLoading(false)
      },
      () => {
        if (cancelled) return
        setError('Could not load your agents.')
        setLoading(false)
      },
    )

    return () => {
      cancelled = true
    }
  }, [currentRevision])

  return { agents, loading, error }
}
