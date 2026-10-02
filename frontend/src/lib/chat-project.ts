/**
 * Project picked for the next new conversation. The chat model adapter reads
 * it while sending, outside React, and the dashboard sets it from the project
 * route; a saved thread carries its own project id.
 */
let selectedProjectId: string | null = null

export function getSelectedProjectId(): string | null {
  return selectedProjectId
}

export function setSelectedProjectId(projectId: string | null): void {
  selectedProjectId = projectId
}
