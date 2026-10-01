/**
 * Marketplace agent names. The catalogue itself lives in
 * `pages/documents/AgentsPage.tsx`; the chat header only needs the label for
 * the id stored on a conversation.
 */
export const agentNames = {
  analyst: 'Research Analyst',
  documents: 'Document Analyst',
  database: 'Database Investigator',
  /** Conversations created while the marketplace still offered Planner. */
  planner: 'Planner',
} as const

export type AgentId = keyof typeof agentNames

/** Human-readable label for a stored agent id, or `null` when none is set. */
export function agentName(agentId: string | null | undefined): string | null {
  if (!agentId) return null
  return agentNames[agentId as AgentId] ?? agentId
}
