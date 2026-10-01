/**
 * Chat event shapes shared by the agent seam, the remote client and the route.
 * Kept apart from `agent.ts` so the remote client can validate events without
 * importing the mock (and without a circular import).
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
  | { type: 'chart'; chart: import('./chat-store').ChatChart }
  | { type: 'usage'; inputTokens: number; outputTokens: number }

export type AgentTurn = {
  role: import('./chat-store').ChatRole
  content: string
}

export type AgentRunInput = {
  /** The prompt the agent answers. */
  message: string
  /** Earlier turns of the conversation, oldest first, without the prompt. */
  history: AgentTurn[]
  /** Marketplace agent picked for the conversation; `null` uses the default. */
  agentId: string | null
  /** Saved conversation id; the agent service uses it as its session id. */
  threadId?: string
  /** Answers from the mock and skips the model when set to `mock`. */
  agentMode?: 'live' | 'mock'
}
