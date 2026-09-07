import { useSyncExternalStore } from 'react'

/**
 * Agent run status, streamed by the API while a reply is generated.
 * Keep the list in sync with `backend/routes/chat.ts`.
 */export const agentRunStatuses = [
  'planning',
  'thinking',
  'executing',
  'tool_calling',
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
  waiting: 'Waiting for a response',
  retrying: 'Retrying',
  completed: 'Completed',
}

/**
 * The chat has one active run, so the status lives in a small module-level
 * store: the transport writes it, the chat UI subscribes to it.
 */
let currentStatus: AgentStatus = 'idle'
const listeners = new Set<() => void>()

export function getAgentStatus(): AgentStatus {
  return currentStatus
}

export function useAgentStatus(): AgentStatus {
  return useSyncExternalStore(subscribeAgentStatus, getAgentStatus)
}

export function setAgentStatus(next: AgentStatus): void {
  if (next === currentStatus) return
  currentStatus = next
  for (const listener of listeners) listener()
}

export function subscribeAgentStatus(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
