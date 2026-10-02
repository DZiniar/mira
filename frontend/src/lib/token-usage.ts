import { useSyncExternalStore } from 'react'

/** Token spend of finished replies, split by the model that reported it. */
export type TokenUsageModel = {
  inputTokens: number
  outputTokens: number
  replies: number
}

/** Token spend of finished replies, accumulated in this browser. */
export type TokenUsage = TokenUsageModel & {
  models: Record<string, TokenUsageModel>
}

/** Versioned so the shape can change without reading stale records. */
const STORAGE_KEY = 'mira.token-usage.v2'

const emptyUsage: TokenUsage = {
  inputTokens: 0,
  outputTokens: 0,
  replies: 0,
  models: {},
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function parseModelUsage(value: unknown): TokenUsageModel | null {
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  if (
    !isCount(record.inputTokens) ||
    !isCount(record.outputTokens) ||
    !isCount(record.replies)
  ) {
    return null
  }
  return {
    inputTokens: record.inputTokens,
    outputTokens: record.outputTokens,
    replies: record.replies,
  }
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

    const models: Record<string, TokenUsageModel> = {}
    if (typeof record.models === 'object' && record.models !== null) {
      for (const [model, value] of Object.entries(record.models)) {
        const parsed = parseModelUsage(value)
        if (parsed) models[model] = parsed
      }
    }

    return {
      inputTokens: record.inputTokens,
      outputTokens: record.outputTokens,
      replies: record.replies,
      models,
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
 * The server copy in `chat_message_usage` is the billing source of truth; this
 * store exists so the header updates on the same event the reply completes.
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

export function addTokenUsage(
  inputTokens: number,
  outputTokens: number,
  model: string,
): void {
  const input = Math.max(0, Math.round(inputTokens))
  const output = Math.max(0, Math.round(outputTokens))
  const previous = currentUsage.models[model] ?? {
    inputTokens: 0,
    outputTokens: 0,
    replies: 0,
  }

  currentUsage = {
    inputTokens: currentUsage.inputTokens + input,
    outputTokens: currentUsage.outputTokens + output,
    replies: currentUsage.replies + 1,
    models: {
      ...currentUsage.models,
      [model]: {
        inputTokens: previous.inputTokens + input,
        outputTokens: previous.outputTokens + output,
        replies: previous.replies + 1,
      },
    },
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
