import { config } from './config'
import { agentStatuses } from './agent-protocol'
import type {
  AgentEvent,
  AgentRunInput,
  AgentStatus,
} from './agent-protocol'
import type { ChatChart } from './chat-store'

/**
 * Client for the Python agent service (`agent-service/`). It speaks the same
 * NDJSON dialect as the public chat API, so the route can pass events through
 * unchanged and keep persistence and auth on the Node side.
 */

function isAgentStatus(value: unknown): value is AgentStatus {
  return (
    typeof value === 'string' &&
    (agentStatuses as readonly string[]).includes(value)
  )
}

/**
 * Headers for the Python service. The token is sent only when configured; a
 * service without one accepts loopback callers only.
 */
function agentHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (config.agentServiceToken) {
    headers['x-agent-token'] = config.agentServiceToken
  }
  return headers
}

function isTokenCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'number')
}

/**
 * A chart the agent service drew with `render_chart`. The service validates it
 * on its side too; checking again here keeps a malformed event from being
 * stored and breaking the reply on reload.
 */
function isChatChart(value: unknown): value is ChatChart {
  if (!isRecord(value)) return false

  if (value.kind === 'kpi') {
    return (
      Array.isArray(value.items) &&
      value.items.length > 0 &&
      value.items.every(
        (item) =>
          isRecord(item) &&
          typeof item.label === 'string' &&
          typeof item.value === 'string',
      )
    )
  }

  if (value.kind === 'bar' || value.kind === 'line') {
    return (
      typeof value.title === 'string' &&
      isStringArray(value.labels) &&
      value.labels.length > 0 &&
      Array.isArray(value.series) &&
      value.series.length > 0 &&
      value.series.every(
        (series) =>
          isRecord(series) &&
          typeof series.label === 'string' &&
          isNumberArray(series.values) &&
          series.values.length === (value.labels as string[]).length,
      )
    )
  }

  if (value.kind === 'pie') {
    return (
      typeof value.title === 'string' &&
      Array.isArray(value.slices) &&
      value.slices.length > 0 &&
      value.slices.every(
        (slice) =>
          isRecord(slice) &&
          typeof slice.label === 'string' &&
          typeof slice.value === 'number',
      )
    )
  }

  return false
}

/** Parses one line into an event, or `null` for lines this client ignores. */
function parseEvent(line: string): AgentEvent | null {
  let payload: unknown
  try {
    payload = JSON.parse(line)
  } catch {
    return null
  }

  if (typeof payload !== 'object' || payload === null) return null
  const event = payload as Record<string, unknown>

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
 * Asks the service for a short title of a new conversation. The model call is
 * separate from the reply, so a title can be generated while the answer
 * streams. Returns `null` when the service answers without a usable title.
 */
export async function requestRemoteChatTitle(
  message: string,
  agentId: string | null,
  reply?: string,
): Promise<string | null> {
  const response = await fetch(`${config.agentServiceUrl}/title`, {
    method: 'POST',
    headers: agentHeaders(),
    body: JSON.stringify({
      message,
      agentId,
      ...(reply?.trim() ? { reply } : {}),
    }),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(
      `Agent title request responded ${response.status}${
        detail ? `: ${detail.slice(0, 200)}` : ''
      }`,
    )
  }

  const payload = (await response.json()) as { title?: unknown }
  if (typeof payload.title !== 'string') return null

  const title = payload.title.replace(/\s+/g, ' ').trim()
  return title ? title.slice(0, 60) : null
}

/**
 * Streams events from `POST /run` on the agent service. The fetch is aborted
 * when the caller stops iterating, so a cancelled chat does not keep the model
 * running.
 */
export async function* runRemoteAgent(
  input: AgentRunInput,
): AsyncGenerator<AgentEvent> {
  const controller = new AbortController()

  try {
    const response = await fetch(`${config.agentServiceUrl}/run`, {
      method: 'POST',
      headers: agentHeaders(),
      body: JSON.stringify({
        message: input.message,
        history: input.history,
        agentId: input.agentId,
        threadId: input.threadId ?? null,
        knowledge: input.knowledge ?? null,
        agentConfig: input.agentConfig ?? null,
      }),
      signal: controller.signal,
    })

    if (!response.ok || !response.body) {
      const detail = await response.text().catch(() => '')
      throw new Error(
        `Agent service responded ${response.status}${
          detail ? `: ${detail.slice(0, 200)}` : ''
        }`,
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
  } finally {
    controller.abort()
  }
}
