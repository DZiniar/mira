import { describe, expect, it } from 'vitest'

import { agentStatuses } from './agent-protocol'
import {
  agentRunStatuses,
  agentStatusLabels,
  isAgentStatus,
} from '../frontend/src/lib/chat-status'

describe('agent status contract', () => {
  it('keeps the backend and frontend status lists in sync', () => {
    expect(agentRunStatuses).toEqual(agentStatuses)
  })

  it('gives every status a label', () => {
    for (const status of agentStatuses) {
      expect(agentStatusLabels[status]).toBeTruthy()
    }
  })

  it('accepts only the known statuses', () => {
    expect(isAgentStatus('thinking')).toBe(true)
    expect(isAgentStatus('idle')).toBe(false)
    expect(isAgentStatus('unknown')).toBe(false)
    expect(isAgentStatus(42)).toBe(false)
  })
})
