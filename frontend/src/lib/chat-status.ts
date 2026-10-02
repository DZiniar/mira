import { useSyncExternalStore } from 'react'

/**
 * Agent run status, streamed by the API while a reply is generated.
 * Keep the list in sync with `backend/agent.ts`.
 */
export const agentRunStatuses = [
  'planning',
  'thinking',
  'executing',
  'tool_calling',
  'searching',
  'searching_documents',
  'reading',
  'fetching',
  'querying',
  'waiting',
  'retrying',
  'completed',
] as const

export type AgentRunStatus = (typeof agentRunStatuses)[number]

/** `idle` is client-only: no run is in flight. */
export type AgentStatus = AgentRunStatus | 'idle'

export function isAgentStatus(value: unknown): value is AgentRunStatus {
  return (
    typeof value === 'string' &&
    (agentRunStatuses as readonly string[]).includes(value)
  )
}

export const agentStatusLabels: Record<AgentRunStatus, string> = {
  planning: 'Planning the task',
  thinking: 'Analyzing the task',
  executing: 'Executing the task',
  tool_calling: 'Calling a tool',
  searching: 'Searching the web',
  searching_documents: 'Searching project documents',
  reading: 'Reading the document',
  fetching: 'Fetching the page',
  querying: 'Querying database',
  waiting: 'Waiting for a response',
  retrying: 'Retrying',
  completed: 'Completed',
}

/**
 * The chat has one active run, so the status lives in a small module-level
 * store: the transport writes it, the chat UI subscribes to it.
 */
let currentStatus: AgentStatus = 'idle'
let currentDetail: string | null = null
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) listener()
}

export function getAgentStatus(): AgentStatus {
  return currentStatus
}

/** Detail of the current status, e.g. the host being fetched. */
export function getAgentStatusDetail(): string | null {
  return currentDetail
}

export function useAgentStatus(): AgentStatus {
  return useSyncExternalStore(subscribeAgentStatus, getAgentStatus)
}

export function useAgentStatusDetail(): string | null {
  return useSyncExternalStore(subscribeAgentStatus, getAgentStatusDetail)
}

export function setAgentStatus(
  next: AgentStatus,
  detail: string | null = null,
): void {
  if (next === currentStatus && detail === currentDetail) return
  currentStatus = next
  currentDetail = detail
  notify()
}

export function subscribeAgentStatus(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
