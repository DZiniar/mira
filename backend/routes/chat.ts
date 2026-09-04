import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import type { AppEnv } from '../middleware/session'

/**
 * Chat API skeleton. The agent runtime is not connected yet, so these routes
 * only prove the auth boundary and define the request/response shapes the
 * frontend can code against.
 */
export const chatRoutes = new Hono<AppEnv>()
  .get('/threads', (c) => {
    const session = c.get('session')!
    // TODO: load threads for session.user.id from the database.
    return c.json({ threads: [], ownerId: session.user.id })
  })
  .post(
    '/messages',
    zValidator(
      'json',
      z.object({
        threadId: z.string().min(1).optional(),
        message: z.string().trim().min(1).max(4000),
      }),
    ),
    (c) => {
      c.get('session')
      const { message } = c.req.valid('json')
      // TODO: forward to the agent runtime and stream the answer back.
      return c.json(
        {
          error: 'Agent is not connected yet.',
          echo: message,
        },
        501,
      )
    },
  )
