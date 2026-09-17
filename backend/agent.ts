import type { ChatRole } from './chat-store'

/**
 * Mock agent. This is the single seam between the chat API and the agent: the
 * route only knows `runAgent`, so connecting a real model later replaces this
 * file and leaves the transport, the stream format and the client untouched.
 *
 * Statuses are duplicated in `frontend/src/lib/chat-status.ts` and events in
 * `frontend/src/lib/chat.ts` — change both sides together.
 */
export const agentStatuses = [
  'planning',
  'thinking',
  'executing',
  'tool_calling',
  'waiting',
  'retrying',
  'completed',
] as const

export type AgentStatus = (typeof agentStatuses)[number]

/** What the agent emits while it works on one reply. */
export type AgentEvent =
  | { type: 'status'; status: AgentStatus }
  | { type: 'text'; delta: string }
  | { type: 'usage'; inputTokens: number; outputTokens: number }

export type AgentTurn = {
  role: ChatRole
  content: string
}

export type AgentRunInput = {
  /** The prompt the agent answers. */
  message: string
  /** Earlier turns of the conversation, oldest first, without the prompt. */
  history: AgentTurn[]
}

/** Shown at the end of every mocked answer so the demo never pretends to reason. */
const MOCK_NOTICE =
  'This reply is produced by the mock agent on the API. The model is not connected yet, so the reasoning is canned.'

/** Splits a reply into word-sized deltas, keeping the whitespace in front. */
function toChunks(text: string): string[] {
  return text.match(/\s*\S+/g) ?? []
}

/**
 * Placeholder token estimate until a real model reports usage: roughly four
 * characters per token, which is close enough to show the token spend.
 */
function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.trim().length / 4))
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/** Keeps a quoted prompt readable inside the answer. */
function shorten(text: string, limit = 120): string {
  if (text.length <= limit) return text
  return `${text.slice(0, limit - 3).trimEnd()}...`
}

/**
 * Canned answers that react to the prompt just enough to exercise the chat:
 * greetings, capability questions and a generic structured answer. The real
 * agent replaces this function with a model call.
 */
function mockReply({ message, history }: AgentRunInput): string {
  const topic = oneLine(message)
  const earlier = history.filter((turn) => turn.role === 'user').length
  const contextLine =
    earlier > 0
      ? `The thread history reaches the agent: ${earlier} earlier ${
          earlier === 1 ? 'message' : 'messages'
        } in this conversation.`
      : 'This is the first message in the conversation.'

  if (/^(hi|hey|hello|yo|good (morning|afternoon|evening))\b/i.test(topic)) {
    return [
      `Hi, Mira here. ${contextLine}`,
      'Tell me what you are working on and I will take it from there.',
      MOCK_NOTICE,
    ].join('\n\n')
  }

  if (/^(help|what can you do)\b/i.test(topic) || /\bcapabilities\b/i.test(topic)) {
    return [
      'Here is what the agent is set up to do once a model is connected:',
      [
        '1. Plan the task before writing.',
        '2. Report its state while it works.',
        '3. Stream the answer word by word and save it to the conversation.',
      ].join('\n'),
      MOCK_NOTICE,
    ].join('\n\n')
  }

  return [
    `Here is a mock answer to "${shorten(topic)}".`,
    [
      'What I would do',
      '1. Restate the request as a concrete result.',
      '2. Pull in the context that is already in this conversation.',
      '3. Draft the shortest answer that reaches that result.',
    ].join('\n'),
    contextLine,
    MOCK_NOTICE,
  ].join('\n\n')
}

/**
 * Scripted stand-in for a real agent run. It reports the usual statuses, then
 * streams the canned answer and a token estimate. Pacing is the route's job,
 * so this generator stays synchronous in spirit and easy to unit test.
 */
async function* runMockAgent(input: AgentRunInput): AsyncGenerator<AgentEvent> {
  yield { type: 'status', status: 'planning' }
  yield { type: 'status', status: 'thinking' }
  yield { type: 'status', status: 'tool_calling' }
  yield { type: 'status', status: 'waiting' }
  yield { type: 'status', status: 'executing' }

  const reply = mockReply(input)
  for (const delta of toChunks(reply)) {
    yield { type: 'text', delta }
  }

  yield {
    type: 'usage',
    inputTokens: estimateTokens(input.message),
    outputTokens: estimateTokens(reply),
  }
}

/**
 * Runs the agent for one prompt. Swap the returned generator for a real model
 * call; the route reacts to the events the same way.
 */
export function runAgent(input: AgentRunInput): AsyncGenerator<AgentEvent> {
  return runMockAgent(input)
}
