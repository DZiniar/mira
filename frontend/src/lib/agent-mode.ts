import { useSyncExternalStore } from 'react'

/**
 * Which agent writes the next reply. `mock` gives canned answers from
 * `backend/agent.ts` and spends no tokens; `live` calls the Python service.
 * Stored per browser so a reload keeps the choice, and sent with every chat
 * request — the API decides whether the live agent is available at all.
 */
export type AgentMode = 'live' | 'mock'

const storageKey = 'mira.agent-mode'

function readMode(): AgentMode {
  try {
    return localStorage.getItem(storageKey) === 'mock' ? 'mock' : 'live'
  } catch {
    return 'live'
  }
}

let mode: AgentMode = readMode()
const listeners = new Set<() => void>()

export function getAgentMode(): AgentMode {
  return mode
}

export function setAgentMode(next: AgentMode): void {
  if (next === mode) return
  mode = next
  try {
    localStorage.setItem(storageKey, next)
  } catch {
    // Storage can be unavailable; the choice still holds for this page.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAgentMode(): AgentMode {
  return useSyncExternalStore(subscribe, getAgentMode, () => 'live')
}
