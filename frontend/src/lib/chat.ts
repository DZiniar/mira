import { isAgentStatus, type AgentRunStatus } from './chat-status'
import { isChatChart, type ChatChart } from './chat-charts'

const apiBase = import.meta.env.VITE_API_URL ?? ''

/** One event of the newline-delimited JSON stream returned by the API. */
export type ChatEvent =
  | { type: 'thread'; threadId: string; title: string }
  | { type: 'status'; status: AgentRunStatus; detail?: string }
  | { type: 'text'; delta: string }
  | { type: 'chart'; chart: ChatChart }
  | { type: 'saved'; messageId: string }
  | {
      type: 'usage'
      model: string
      inputTokens: number
      outputTokens: number
    }

function isTokenCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function parseEvent(line: string): ChatEvent | null {
  let payload: unknown
  try {
    payload = JSON.parse(line)
  } catch {
    return null
  }

  if (typeof payload !== 'object' || payload === null) return null
  const event = payload as Record<string, unknown>

  if (
    event.type === 'thread' &&
    typeof event.threadId === 'string' &&
    typeof event.title === 'string'
  ) {
    return { type: 'thread', threadId: event.threadId, title: event.title }
  }
  if (event.type === 'status' && isAgentStatus(event.status)) {
    return {
      type: 'status',
      status: event.status,
      ...(typeof event.detail === 'string' && event.detail.trim()
        ? { detail: event.detail }
        : {}),
    }
  }
  if (event.type === 'text' && typeof event.delta === 'string') {
    return { type: 'text', delta: event.delta }
  }
  if (event.type === 'chart' && isChatChart(event.chart)) {
    return { type: 'chart', chart: event.chart }
  }
  if (event.type === 'saved' && typeof event.messageId === 'string') {
    return { type: 'saved', messageId: event.messageId }
  }
  if (
    event.type === 'usage' &&
    isTokenCount(event.inputTokens) &&
    isTokenCount(event.outputTokens)
  ) {
    return {
      type: 'usage',
      model:
        typeof event.model === 'string' && event.model.trim()
          ? event.model
          : 'unknown',
      inputTokens: event.inputTokens,
      outputTokens: event.outputTokens,
    }
  }
  return null
}

/**
 * Minimal chat transport: posts the user message and yields the events the API
 * streams back, in order. The backend answers with NDJSON, so a chunk can end
 * in the middle of a line and lines are buffered until complete.
 */
export async function* streamChatReply(
  message: string,
  {
    threadId,
    agentId,
    projectId,
    regenerate,
    agentMode,
    titleMode,
    signal,
  }: {
    /** Existing conversation to continue; omit to start a new one. */
    threadId?: string | null
    /** Marketplace agent for a new conversation; ignored by existing threads. */
    agentId?: string | null
    /** Project that owns a new conversation; ignored by existing threads. */
    projectId?: string | null
    /** Ask for another answer to the last stored prompt, without saving it twice. */
    regenerate?: boolean
    /** Mock keeps the canned agent and spends no tokens. */
    agentMode?: 'live' | 'mock'
    /** `agent` asks the live model for a short title of a new conversation. */
    titleMode?: 'prompt' | 'agent'
    signal: AbortSignal
  },
): AsyncGenerator<ChatEvent> {
  const response = await fetch(`${apiBase}/api/chat/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      ...(threadId ? { threadId } : {}),
      ...(agentId ? { agentId } : {}),
      ...(projectId ? { projectId } : {}),
      ...(regenerate ? { regenerate: true } : {}),
      ...(agentMode ? { agentMode } : {}),
      ...(titleMode ? { titleMode } : {}),
    }),
    credentials: 'include',
    signal,
  })

  if (!response.ok || !response.body) {
    // Prefer the API's message: a budget stop (402) explains how to resume.
    const payload = (await response.json().catch(() => null)) as {
      error?: unknown
    } | null
    throw new Error(
      typeof payload?.error === 'string' && payload.error.trim()
        ? payload.error
        : `Chat request failed: ${response.status}`,
    )
  }

  const reader = response.body
    .pipeThrough(new TextDecoderStream())
    .getReader()

  let buffer = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += value
      let newline = buffer.indexOf('\n')
      while (newline !== -1) {
        const line = buffer.slice(0, newline).trim()
        buffer = buffer.slice(newline + 1)
        if (line) {
          const event = parseEvent(line)
          if (event) yield event
        }
        newline = buffer.indexOf('\n')
      }
    }

    const tail = buffer.trim()
    if (tail) {
      const event = parseEvent(tail)
      if (event) yield event
    }
  } finally {
    reader.releaseLock()
  }
}
