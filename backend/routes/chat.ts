import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { stream } from 'hono/streaming'
import type { AppEnv } from '../middleware/session'
import {
  addChatMessage,
  createChatShare,
  createChatThread,
  getChatThread,
  listChatThreads,
  titleFromMessage,
  type ChatThreadDetail,
  type ChatThreadSummary,
} from '../chat-store'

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
  | { type: 'thread'; threadId: string; title: string }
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

/** Markdown transcript of a conversation, used by the export action. */
function threadToMarkdown(thread: ChatThreadDetail): string {
  const lines = [`# ${thread.title}`, '']
  for (const message of thread.messages) {
    const author = message.role === 'user' ? 'You' : 'Mira'
    lines.push(`**${author}**`, '', message.content, '')
  }
  return lines.join('\n').trimEnd() + '\n'
}

/**
 * Chat API. Conversations are stored in SQLite per user: every request either
 * opens an existing thread or creates one, the user message is written before
 * the reply starts streaming, and the assistant answer is saved when the run
 * ends (or with the text produced so far when it is cancelled).
 */
export const chatRoutes = new Hono<AppEnv>()
  .get('/threads', (c) => {
    const session = c.get('session')!
    return c.json({ threads: listChatThreads(session.user.id) })
  })
  .get('/threads/:threadId', (c) => {
    const session = c.get('session')!
    const thread = getChatThread(session.user.id, c.req.param('threadId'))

    if (!thread) {
      return c.json({ error: 'Conversation not found.' }, 404)
    }
    return c.json(thread)
  })
  .get('/threads/:threadId/export', (c) => {
    const session = c.get('session')!
    const thread = getChatThread(session.user.id, c.req.param('threadId'))

    if (!thread) {
      return c.json({ error: 'Conversation not found.' }, 404)
    }
    return c.text(threadToMarkdown(thread), 200, {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'no-store',
    })
  })
  .post('/threads/:threadId/share', (c) => {
    const session = c.get('session')!
    const token = createChatShare(session.user.id, c.req.param('threadId'))

    if (!token) {
      return c.json({ error: 'Conversation not found.' }, 404)
    }
    return c.json({ token })
  })
  .post(
    '/messages',
    zValidator(
      'json',
      z.object({
        threadId: z.string().min(1).optional(),
        message: z.string().trim().min(1).max(4000),
        /**
         * Set when the client asks for another answer to the last user
         * message: the message is already stored and must not be duplicated.
         */
        regenerate: z.boolean().optional(),
      }),
    ),
    (c) => {
      const session = c.get('session')!
      const { threadId: requestedThreadId, message, regenerate } =
        c.req.valid('json')

      let thread: ChatThreadSummary
      if (requestedThreadId) {
        const existing = getChatThread(session.user.id, requestedThreadId)
        if (!existing) {
          return c.json({ error: 'Conversation not found.' }, 404)
        }
        thread = existing
      } else {
        thread = createChatThread(
          session.user.id,
          titleFromMessage(message),
        )
      }

      // A regenerated reply belongs to the prompt already saved in the
      // thread; only a fresh message is appended to the history.
      if (!(regenerate && requestedThreadId)) {
        addChatMessage(thread.id, 'user', message)
      }

      c.header('Content-Type', 'application/x-ndjson; charset=utf-8')
      c.header('Cache-Control', 'no-store')

      // NDJSON stream: one JSON event per line, so the thread id, status
      // updates, reply text and usage travel over one connection.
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

        let answer = ''
        let saved = false
        const saveAnswer = () => {
          if (saved || answer.trim() === '') return
          addChatMessage(thread.id, 'assistant', answer)
          saved = true
        }

        try {
          // The client needs the id of a freshly created thread to keep
          // appending to it; for an existing one this is the same id.
          if (
            !(await emit({
              type: 'thread',
              threadId: thread.id,
              title: thread.title,
            }))
          ) {
            return
          }

          if (!(await step('planning', 400))) return
          if (!(await step('thinking', 600))) return
          if (!(await step('waiting', 400))) return
          if (!(await emit({ type: 'status', status: 'executing' }))) return

          const reply = [
            'Mira is not connected to an agent yet.',
            'This reply is streamed live by the API and saved to your history, so the chat pipeline works end to end.',
            `You sent: "${message}"`,
          ].join(' ')

          for (const chunk of toChunks(reply)) {
            if (!(await emit({ type: 'text', delta: chunk }))) return
            answer += chunk
            await stream.sleep(40)
          }

          await emit({
            type: 'usage',
            inputTokens: estimateTokens(message),
            outputTokens: estimateTokens(reply),
          })

          // Save before `completed`: the list refresh triggered by that event
          // must already see the finished reply.
          saveAnswer()
          await emit({ type: 'status', status: 'completed' })
        } finally {
          // A cancelled run keeps the part the user has already seen.
          saveAnswer()
        }
      })
    },
  )
