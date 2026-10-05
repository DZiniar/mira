import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import type { AppEnv } from '../middleware/session'
import {
  agentIconIds,
  agentToolIds,
  archiveUserAgent,
  createUserAgent,
  getUserAgent,
  listUserAgents,
  updateUserAgent,
  userAgentLimits,
} from '../user-agent-store'

const {
  nameMin,
  nameMax,
  descriptionMax,
  promptMin,
  promptMax,
  toolsMin,
  toolsMax,
  startersMax,
  starterMin,
  starterMax,
} = userAgentLimits

const name = z.string().trim().min(nameMin).max(nameMax)
const description = z.string().trim().max(descriptionMax)
const icon = z.enum(agentIconIds)
const systemPrompt = z.string().trim().min(promptMin).max(promptMax)
const tools = z.array(z.enum(agentToolIds)).min(toolsMin).max(toolsMax)
const starters = z
  .array(z.string().trim().min(starterMin).max(starterMax))
  .max(startersMax)

const agentBody = z.object({
  name,
  description: description.default(''),
  icon: icon.default('smart_toy'),
  systemPrompt,
  tools,
  starters: starters.default([]),
})

// A patch leaves absent fields untouched; defaults must not overwrite them.
const agentPatch = z
  .object({
    name: name.optional(),
    description: description.optional(),
    icon: icon.optional(),
    systemPrompt: systemPrompt.optional(),
    tools: tools.optional(),
    starters: starters.optional(),
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: 'Send at least one field to update.',
  })

/** Human-readable conflict for the two write rejections. */
function conflictResponse(reason: 'limit' | 'duplicate'): {
  error: string
  status: 409
} {
  return reason === 'limit'
    ? {
        error: `You can have ${userAgentLimits.maxActive} active agents. Archive one before creating another.`,
        status: 409,
      }
    : {
        error: 'Another agent already uses that name.',
        status: 409,
      }
}

/**
 * User-built agents. Every route is scoped to the signed-in owner; a foreign
 * id answers 404 so the API never reveals that someone else's agent exists.
 */
export const agentRoutes = new Hono<AppEnv>()
  .get('/', (c) => {
    const session = c.get('session')!
    return c.json({ agents: listUserAgents(session.user.id) })
  })
  .post('/', zValidator('json', agentBody), (c) => {
    const session = c.get('session')!
    const input = c.req.valid('json')
    const result = createUserAgent(session.user.id, input)

    if (!result.ok) {
      return c.json(conflictResponse(result.reason), 409)
    }
    return c.json(result.agent, 201)
  })
  .get('/:agentId', (c) => {
    const session = c.get('session')!
    const agent = getUserAgent(session.user.id, c.req.param('agentId'))
    if (!agent) {
      return c.json({ error: 'Agent not found.' }, 404)
    }
    return c.json(agent)
  })
  .patch(
    '/:agentId',
    zValidator('json', agentPatch),
    (c) => {
      const session = c.get('session')!
      const result = updateUserAgent(
        session.user.id,
        c.req.param('agentId'),
        c.req.valid('json'),
      )

      if (!result) {
        return c.json({ error: 'Agent not found.' }, 404)
      }
      if (!result.ok) {
        return c.json(conflictResponse(result.reason), 409)
      }
      return c.json(result.agent)
    },
  )
  .delete('/:agentId', (c) => {
    const session = c.get('session')!
    if (!archiveUserAgent(session.user.id, c.req.param('agentId'))) {
      return c.json({ error: 'Agent not found.' }, 404)
    }
    return c.json({ archived: true })
  })
