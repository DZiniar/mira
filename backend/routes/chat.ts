import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { stream } from 'hono/streaming'
import type { AppEnv } from '../middleware/session'
import {
  agentServiceEnabled,
  generateChatTitle,
  runAgent,
  type AgentStatus,
  type AgentTurn,
} from '../agent'
import {
  addChatMessage,
  chatReportReasons,
  createChatShare,
  createChatThread,
  getChatThread,
  getUserBudget,
  listChatThreads,
  rateChatMessage,
  reportChatMessage,
  setChatThreadTitle,
  titleFromMessage,
  type ChatChart,
  type ChatChartPlacement,
  type ChatMessageRating,
  type ChatMessageUsage,
  type ChatThreadDetail,
  type ChatThreadSummary,
} from '../chat-store'
import { config } from '../config'
import { getProjectKnowledge, ownsProject } from '../project-store'
import { getActiveUserAgent, getUserAgentForRun } from '../user-agent-store'

/** One line of the newline-delimited JSON stream returned by `POST /messages`. */
type ChatEvent =
  | { type: 'thread'; threadId: string; title: string }
  | { type: 'status'; status: AgentStatus; detail?: string }
  | { type: 'text'; delta: string }
  | { type: 'chart'; chart: ChatChart }
  | { type: 'saved'; messageId: string }
  | {
      type: 'usage'
      model: string
      inputTokens: number
      outputTokens: number
    }

/**
 * How long the mock agent's status stays on screen before the next event.
 * Pacing lives here because the agent only produces events.
 */
const statusDelays: Record<AgentStatus, number> = {
  planning: 400,
  thinking: 600,
  tool_calling: 500,
  searching: 0,
  searching_documents: 0,
  reading: 0,
  fetching: 0,
  querying: 0,
  waiting: 400,
  executing: 0,
  retrying: 400,
  completed: 0,
}

/** Delay between streamed words, so the client renders a live answer. */
const textDelay = 40

/**
 * Earlier turns the agent gets as context. On regenerate the stored trailing
 * prompt is the one being answered again, so it is left out.
 */
function agentHistory(
  thread: ChatThreadDetail,
  regenerate: boolean,
): AgentTurn[] {
  const messages = [...thread.messages]
  if (regenerate) {
    // The stored trailing answer is the one being replaced and the prompt it
    // answers is sent as `message`, so neither belongs in the earlier turns.
    while (messages.at(-1)?.role === 'assistant') messages.pop()
    while (messages.at(-1)?.role === 'user') messages.pop()
  }
  return messages.map(({ role, content }) => ({ role, content }))
}

/** Markdown transcript of a conversation, used by the export action. */
function threadToMarkdown(thread: ChatThreadDetail): string {
  const lines = [`# ${thread.title}`, '']
  for (const message of thread.messages) {
    const author = message.role === 'user' ? 'You' : 'Mira'
    lines.push(`**${author}**`, '', message.content, '')
    for (const { chart } of message.charts) {
      const title = 'title' in chart && chart.title ? chart.title : 'Chart'
      lines.push(`*[Chart: ${title}]*`, '')
    }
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
  .put(
    '/messages/:messageId/rating',
    zValidator(
      'json',
      z.object({
        /** 1 is a thumbs up, -1 a thumbs down, 0 clears the vote. */
        rating: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
      }),
    ),
    (c) => {
      const session = c.get('session')!
      const { rating } = c.req.valid('json')
      const next = rateChatMessage(
        session.user.id,
        c.req.param('messageId'),
        rating as ChatMessageRating,
      )

      if (next === undefined) {
        return c.json({ error: 'Message not found.' }, 404)
      }
      return c.json({ rating: next })
    },
  )
  .post(
    '/messages/:messageId/report',
    zValidator(
      'json',
      z.object({
        reason: z.enum(chatReportReasons),
        comment: z.string().trim().max(2000).optional(),
      }),
    ),
    (c) => {
      const session = c.get('session')!
      const { reason, comment } = c.req.valid('json')
      const saved = reportChatMessage(
        session.user.id,
        c.req.param('messageId'),
        reason,
        comment && comment.length > 0 ? comment : null,
      )

      if (!saved) {
        return c.json({ error: 'Message not found.' }, 404)
      }
      return c.json({ reported: true })
    },
  )
  .post(
    '/messages',
    zValidator(
      'json',
      z.object({
        threadId: z.string().min(1).optional(),
        /** Project the new conversation belongs to. */
        projectId: z.string().trim().min(1).max(64).optional(),
        /** Marketplace agent for a new conversation; saved on the thread. */
        agentId: z.string().trim().min(1).max(40).optional(),
        message: z.string().trim().min(1).max(4000),
        /**
         * `mock` answers from `backend/agent.ts` and spends no tokens. Only
         * `live` reaches the Python service.
         */
        agentMode: z.enum(['live', 'mock']).optional(),
        /**
         * `agent` asks the live model for a short title of a new conversation;
         * `prompt` keeps the first 60 characters of the first user message.
         */
        titleMode: z.enum(['prompt', 'agent']).optional(),
        /**
         * Set when the client asks for another answer to the last user
         * message: the message is already stored and must not be duplicated.
         */
        regenerate: z.boolean().optional(),
      }),
    ),
    (c) => {
      const session = c.get('session')!
      const {
        threadId: requestedThreadId,
        agentId,
        projectId: requestedProjectId,
        message,
        regenerate,
        agentMode,
        titleMode,
      } = c.req.valid('json')

      // Without a configured service there is no live agent to fall back to.
      const mock = agentMode === 'mock' || !agentServiceEnabled

      // A hard monthly cap: replies already cost money, so a new turn is
      // refused once the spend reached the limit. The check is per request,
      // so a reply that crosses the cap still finishes and is billed.
      const budget = getUserBudget(session.user.id)
      if (budget.status === 'exceeded') {
        const spent = budget.spent.toFixed(2)
        const limit = budget.limit?.toFixed(2) ?? '0.00'
        return c.json(
          {
            error: `Monthly budget reached ($${spent} of $${limit}). Raise or remove it on the Usage page to keep chatting.`,
            budget,
          },
          402,
        )
      }

      // A new conversation may only start with an active agent of this user.
      // Archived agents keep answering threads that already use them.
      if (
        !requestedThreadId &&
        agentId?.startsWith('ua_') &&
        !getActiveUserAgent(session.user.id, agentId)
      ) {
        return c.json({ error: 'Unknown agent.' }, 400)
      }

      let thread: ChatThreadSummary
      let history: AgentTurn[] = []
      if (requestedThreadId) {
        const existing = getChatThread(session.user.id, requestedThreadId)
        if (!existing) {
          return c.json({ error: 'Conversation not found.' }, 404)
        }
        thread = existing
        history = agentHistory(existing, Boolean(regenerate))
      } else {
        // A project-scoped conversation must point at a project of this user.
        if (requestedProjectId && !ownsProject(session.user.id, requestedProjectId)) {
          return c.json({ error: 'Project not found.' }, 404)
        }
        thread = createChatThread(
          session.user.id,
          titleFromMessage(message),
          agentId ?? null,
          requestedProjectId ?? null,
        )
      }

      // A regenerated reply belongs to the prompt already saved in the
      // thread; only a fresh message is appended to the history.
      if (!(regenerate && requestedThreadId)) {
        addChatMessage(thread.id, 'user', message)
      }

      // Only the Document Analyst reads project files. Loading them here keeps
      // ownership checks and the Markdown conversion on the Node side; the
      // other agents never see project documents at all. Ownership is checked
      // again on every run, so a thread cannot keep reading a project after
      // access to it is gone.
      // A user-built agent gets its config on every run: edits apply from the
      // next message, and an archived agent still answers its old threads.
      const userAgent = thread.agentId?.startsWith('ua_')
        ? getUserAgentForRun(session.user.id, thread.agentId)
        : null
      const agentConfig = userAgent
        ? {
            name: userAgent.name,
            systemPrompt: userAgent.systemPrompt,
            tools: userAgent.tools,
          }
        : null
      const wantsDocuments =
        thread.agentId === 'documents' ||
        Boolean(userAgent?.tools.includes('documents'))

      const knowledge =
        !mock &&
        wantsDocuments &&
        thread.projectId &&
        ownsProject(session.user.id, thread.projectId)
          ? getProjectKnowledge(session.user.id, thread.projectId, {
              maxChars: config.knowledgeMaxChars,
              maxFiles: config.knowledgeMaxFiles,
            })
          : null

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

        const step = async (status: AgentStatus) => {
          if (!(await emit({ type: 'status', status }))) return false
          await stream.sleep(statusDelays[status])
          return !stream.aborted
        }

        // Pacing belongs to the mock: a real model streams at its own speed.
        const paced = mock

        let answer = ''
        // A chart remembers how much text came before it, so the saved reply
        // keeps the same prose/chart order as the live stream.
        const charts: ChatChartPlacement[] = []
        // The last usage event of the run belongs to this reply; the model
        // reports it just before the answer completes.
        let usage: ChatMessageUsage | null = null
        let saved = false
        const saveAnswer = (): string | null => {
          if (saved || (answer.trim() === '' && charts.length === 0)) {
            return null
          }
          const message = addChatMessage(
            thread.id,
            'assistant',
            answer,
            [...charts],
            usage,
            { replaceReply: Boolean(regenerate && requestedThreadId) },
          )
          saved = true
          return message.id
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

          // The mock agent produces statuses, text deltas and usage; this
          // route only adds pacing and persistence. A real stream is already
          // paced by the model, so the artificial delays stay off.
          for await (const event of runAgent({
            message,
            history,
            agentId: thread.agentId,
            agentConfig,
            threadId: thread.id,
            agentMode: mock ? 'mock' : 'live',
            knowledge,
          })) {
            if (event.type === 'status') {
              if (paced) {
                if (!(await step(event.status))) return
              } else if (!(await emit(event))) {
                return
              }
              continue
            }

            if (event.type === 'text') {
              if (!(await emit(event))) return
              answer += event.delta
              if (paced) await stream.sleep(textDelay)
              continue
            }

            if (event.type === 'chart') {
              if (!(await emit(event))) return
              charts.push({ chart: event.chart, after: answer.length })
              continue
            }

            if (event.type === 'usage') {
              usage = {
                model: event.model,
                inputTokens: event.inputTokens,
                outputTokens: event.outputTokens,
              }
              if (!(await emit(event))) return
              continue
            }

            if (!(await emit(event))) return
          }

          // Save before `completed`: the list refresh triggered by that event
          // must already see the finished reply. The client needs the stored
          // id to rate or report the reply it has just watched arrive.
          const messageId = saveAnswer()
          if (messageId) await emit({ type: 'saved', messageId })

          // Name the conversation from the first exchange, after the reply
          // exists: the model sees what the chat was about, not only the
          // prompt, so it writes a topic instead of echoing the message.
          if (!requestedThreadId && titleMode === 'agent' && !mock) {
            const title = await generateChatTitle(
              message,
              agentId ?? null,
              answer,
            )
            if (title) setChatThreadTitle(thread.id, title)
          }

          await emit({ type: 'status', status: 'completed' })
        } catch (error) {
          // Headers are already sent, so a failed run cannot turn into an
          // error response. Keep the stream open no further and log it; the
          // partial answer is saved in `finally`.
          console.error('Agent run failed:', error)
        } finally {
          // A cancelled run keeps the part the user has already seen.
          saveAnswer()
        }
      })
    },
  )
