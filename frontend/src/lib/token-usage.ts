import { useSyncExternalStore } from 'react'

/** Token spend of finished replies, accumulated in this browser. */
export type TokenUsage = {
  inputTokens: number
  outputTokens: number
  replies: number
}

/** Versioned so the shape can change without reading stale records. */
const STORAGE_KEY = 'mira.token-usage.v1'

const emptyUsage: TokenUsage = { inputTokens: 0, outputTokens: 0, replies: 0 }

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function parseUsage(raw: string | null): TokenUsage {
  if (!raw) return emptyUsage

  try {
    const payload: unknown = JSON.parse(raw)
    if (typeof payload !== 'object' || payload === null) return emptyUsage

    const record = payload as Record<string, unknown>
    if (
      !isCount(record.inputTokens) ||
      !isCount(record.outputTokens) ||
      !isCount(record.replies)
    ) {
      return emptyUsage
    }

    return {
      inputTokens: record.inputTokens,
      outputTokens: record.outputTokens,
      replies: record.replies,
    }
  } catch {
    return emptyUsage
  }
}

function readStorage(): TokenUsage {
  try {
    return parseUsage(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    // Storage can be disabled; usage then only lives in memory.
    return emptyUsage
  }
}

/**
 * Chat has one running counter, so usage lives in a module-level store that
 * mirrors localStorage: the transport adds to it, the chat UI subscribes.
 */
let currentUsage = readStorage()
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) listener()
}

export function getTokenUsage(): TokenUsage {
  return currentUsage
}

export function useTokenUsage(): TokenUsage {
  return useSyncExternalStore(subscribeTokenUsage, getTokenUsage)
}

export function addTokenUsage(inputTokens: number, outputTokens: number): void {
  currentUsage = {
    inputTokens: currentUsage.inputTokens + Math.max(0, Math.round(inputTokens)),
    outputTokens:
      currentUsage.outputTokens + Math.max(0, Math.round(outputTokens)),
    replies: currentUsage.replies + 1,
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(currentUsage))
  } catch {
    // Keep the in-memory counter when persistence is unavailable.
  }

  notify()
}

export function subscribeTokenUsage(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// Keep tabs in sync: another tab's reply updates this one without a reload.
window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY) return
  currentUsage = parseUsage(event.newValue)
  notify()
})
