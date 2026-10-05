import type { ChatModelAdapter, ThreadMessage } from '@assistant-ui/react'
import { streamChatReply } from './chat'
import { getAgentStatus, setAgentStatus } from './chat-status'
import { getSelectedAgentId } from './chat-agent'
import { getSelectedProjectId } from './chat-project'
import { getAgentMode } from './agent-mode'
import { getChatTitleMode } from './chat-title-mode'
import type { ChatMessagePart } from './chat-charts'
import {
  getCurrentThreadId,
  notifyChatThreadsChanged,
  setCurrentThreadId,
} from './chat-threads'
import { addTokenUsage } from './token-usage'
import { invalidateUsage } from './usage-stats'

/**
 * Set by the "Regenerate" action, read by the next run. The runtime gives the
 * adapter no hint that it is re-running an existing message, while the API
 * must know not to store the same prompt twice.
 */
let pendingRegeneration = false

export function requestChatRegeneration(): void {
  pendingRegeneration = true
}

function textOf(message: ThreadMessage | undefined): string {
  if (!message || !('content' in message)) return ''
  return message.content
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n')
}

/**
 * assistant-ui model adapter backed by our API. The runtime expects each update
 * to carry the full answer so far, not just the latest delta. Status events are
 * not message content: they go to the agent status store instead, and the
 * thread event carries the id the backend saved the conversation under.
 */
export const miraChatModel: ChatModelAdapter = {
  async *run({ messages, abortSignal }) {
    // Read once: a run that fails must not turn the next send into a reload.
    const regenerate = pendingRegeneration
    pendingRegeneration = false

    const lastUserMessage = [...messages]
      .reverse()
      .find((message) => message.role === 'user')

    // Continue the conversation opened in the dashboard; a new one sends no
    // id and the backend creates the thread.
    const threadId = getCurrentThreadId()

    // Parts keep the order events arrive in: text around charts stays where it
    // streamed, and the charts sit between the paragraphs they belong to.
    const parts: ChatMessagePart[] = []
    // The stored id arrives once the backend has saved the reply. The actions
    // under the bubble need it to rate or report this exact message.
    let savedMessageId: string | null = null
    const snapshot = () => ({
      content: parts.map((part) =>
        part.type === 'text' ? { ...part } : part,
      ),
      ...(savedMessageId
        ? { metadata: { custom: { messageId: savedMessageId } } }
        : {}),
    })

    try {
      for await (const event of streamChatReply(textOf(lastUserMessage), {
        threadId,
        agentId: getSelectedAgentId(),
        projectId: getSelectedProjectId(),
        agentMode: getAgentMode(),
        titleMode: getChatTitleMode(),
        regenerate,
        signal: abortSignal,
      })) {
        if (event.type === 'thread') {
          setCurrentThreadId(event.threadId)
          notifyChatThreadsChanged()
          continue
        }

        if (event.type === 'status') {
          setAgentStatus(event.status, event.detail ?? null)
          continue
        }

        if (event.type === 'usage') {
          addTokenUsage(event.inputTokens, event.outputTokens, event.model)
          // The server saved this usage with the reply, so the Usage page's
          // cached billing totals are now stale.
          invalidateUsage()
          continue
        }

        if (event.type === 'saved') {
          savedMessageId = event.messageId
          yield snapshot()
          continue
        }

        if (event.type === 'chart') {
          const chartIndex = parts.filter((part) => part.type === 'data').length
          parts.push({
            type: 'data',
            id: `chart-${chartIndex}`,
            name: 'chart',
            data: event.chart,
          })
          yield snapshot()
          continue
        }

        const last = parts.at(-1)
        if (last?.type === 'text') {
          parts[parts.length - 1] = { type: 'text', text: last.text + event.delta }
        } else {
          parts.push({ type: 'text', text: event.delta })
        }
        yield snapshot()
      }
    } finally {
      // A cancelled or failed run never reports a final status.
      if (getAgentStatus() !== 'completed') setAgentStatus('idle')
      // The backend saves the reply as the stream ends; refresh the history.
      notifyChatThreadsChanged()
    }
  },
}
