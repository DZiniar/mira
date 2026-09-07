import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { stream } from 'hono/streaming'
import type { AppEnv } from '../middleware/session'

/**
 * Statuses the agent reports while it works on a reply. Keep in sync with
 * `frontend/src/lib/chat-status.ts`.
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

/** One line of the newline-delimited JSON stream returned by `POST /messages`. */
type ChatEvent =
  | { type: 'status'; status: AgentStatus }
  | { type: 'text'; delta: string }
  | { type: 'usage'; inputTokens: number; outputTokens: number }

/** Splits a reply into word-sized chunks so the client can watch it stream. */
function toChunks(text: string): string[] {
  return text.match(/\s*\S+/g) ?? []
}

/**
 * Placeholder token estimate until a real model reports usage: roughly four
 * characters per token, which is close enough to show the token spend.
 */
function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.trim().length / 4))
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

      c.header('Content-Type', 'application/x-ndjson; charset=utf-8')
      c.header('Cache-Control', 'no-store')

      // NDJSON stream: one JSON event per line, so status updates and reply
      // text travel over one connection and the client can tell them apart.
      return stream(c, async (stream) => {
        const emit = async (event: ChatEvent) => {
          if (stream.aborted) return false
          await stream.write(`${JSON.stringify(event)}\n`)
          return true
        }

        const step = async (status: AgentStatus, delay: number) => {
          if (!(await emit({ type: 'status', status }))) return false
          await stream.sleep(delay)
          return !stream.aborted
        }

        if (!(await step('planning', 400))) return
        if (!(await step('thinking', 600))) return
        if (!(await step('waiting', 400))) return
        if (!(await emit({ type: 'status', status: 'executing' }))) return

        const reply = [
          'Mira is not connected to an agent yet.',
          'This reply is streamed live by the API, so the chat pipeline works end to end.',
          `You sent: "${message}"`,
        ].join(' ')

        for (const chunk of toChunks(reply)) {
          if (!(await emit({ type: 'text', delta: chunk }))) return
          await stream.sleep(40)
        }

        await emit({
          type: 'usage',
          inputTokens: estimateTokens(message),
          outputTokens: estimateTokens(reply),
        })
        await emit({ type: 'status', status: 'completed' })
      })
    },
  )
