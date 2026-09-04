import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { streamText } from 'hono/streaming'
import type { AppEnv } from '../middleware/session'

/** Splits a reply into word-sized chunks so the client can watch it stream. */
function toChunks(text: string): string[] {
  return text.match(/\s*\S+/g) ?? []
}

/**
 * Chat API skeleton. The agent runtime is not connected yet, so the backend
 * streams a fixed stand-in reply: it proves the auth boundary and the streaming
 * pipeline end to end.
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

      // Plain text stream: the client appends chunks until the body closes.
      return streamText(c, async (stream) => {
        const reply = [
          'Mira is not connected to an agent yet.',
          'This reply is streamed live by the API, so the chat pipeline works end to end.',
          `You sent: "${message}"`,
        ].join(' ')

        for (const chunk of toChunks(reply)) {
          if (stream.aborted) return
          await stream.write(chunk)
          await stream.sleep(40)
        }
      })
    },
  )
