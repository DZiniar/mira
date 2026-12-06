import { describe, expect, it } from 'vitest'

import { agentTool, agentToolIds, agentTools } from './agent-tools'

describe('agent tools', () => {
  it('has metadata for every allowed tool id', () => {
    expect(agentTools.map((tool) => tool.id).sort()).toEqual(
      [...agentToolIds].sort(),
    )
  })

  it('does not repeat tool ids', () => {
    expect(new Set(agentToolIds).size).toBe(agentToolIds.length)
  })

  it('falls back to the first tool for an unknown id', () => {
    expect(agentTool('unknown' as Parameters<typeof agentTool>[0])).toBe(
      agentTools[0],
    )
  })
})
