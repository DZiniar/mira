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
  'searching',
  'searching_documents',
  'reading',
  'fetching',
  'querying',
  'waiting',
  'retrying',
  'completed',
] as const

export type AgentStatus = (typeof agentStatuses)[number]

/** What the agent emits while it works on one reply. */
export type AgentEvent =
  | {
      type: 'status'
      status: AgentStatus
      /** Extra context, e.g. the site being fetched. */
      detail?: string
    }
  | { type: 'text'; delta: string }
  | { type: 'chart'; chart: import('./chat-store').ChatChart }
  | {
      type: 'usage'
      /** Model that reported the counts; `mock` for the canned agent. */
      model: string
      inputTokens: number
      outputTokens: number
    }

export type AgentTurn = {
  role: import('./chat-store').ChatRole
  content: string
}

export type AgentConfig = {
  name: string
  systemPrompt: string
  tools: import('./user-agent-store').AgentToolId[]
}

export type AgentRunInput = {
  /** The prompt the agent answers. */
  message: string
  /** Earlier turns of the conversation, oldest first, without the prompt. */
  history: AgentTurn[]
  /** Marketplace agent picked for the conversation; `null` uses the default. */
  agentId: string | null
  /** Config of a user-built agent; the Python service assembles the profile. */
  agentConfig?: AgentConfig | null
  /** Saved conversation id; the agent service uses it as its session id. */
  threadId?: string
  /** Answers from the mock and skips the model when set to `mock`. */
  agentMode?: 'live' | 'mock'
  /**
   * Documents of the project the conversation lives in, for the Document
   * Analyst. Other agents never receive them.
   */
  knowledge?: import('./project-store').AgentKnowledge | null
}
