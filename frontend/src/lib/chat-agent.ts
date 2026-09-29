/**
 * Marketplace agent picked for the next new conversation. The chat model
 * adapter reads it while sending, outside React, and the dashboard sets it
 * from `?agent=<id>`; a saved thread carries its own agent id.
 */
let selectedAgentId: string | null = null

export function getSelectedAgentId(): string | null {
  return selectedAgentId
}

export function setSelectedAgentId(agentId: string | null): void {
  selectedAgentId = agentId
}
