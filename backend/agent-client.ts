import { config } from './config'
import { agentStatuses } from './agent-protocol'
import type {
  AgentEvent,
  AgentRunInput,
  AgentStatus,
} from './agent-protocol'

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

function isTokenCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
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
    return { type: 'status', status: event.status }
  }
  if (event.type === 'text' && typeof event.delta === 'string') {
    return { type: 'text', delta: event.delta }
  }
  if (
    event.type === 'usage' &&
    isTokenCount(event.inputTokens) &&
    isTokenCount(event.outputTokens)
  ) {
    return {
      type: 'usage',
      inputTokens: event.inputTokens,
      outputTokens: event.outputTokens,
    }
  }
  return null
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
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: input.message,
        history: input.history,
        agentId: input.agentId,
        threadId: input.threadId ?? null,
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
