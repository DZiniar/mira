import type { ChatModelAdapter, ThreadMessage } from '@assistant-ui/react'
import { streamChatReply } from './chat'
import { getAgentStatus, setAgentStatus } from './chat-status'
import {
  getCurrentThreadId,
  notifyChatThreadsChanged,
  setCurrentThreadId,
} from './chat-threads'
import { addTokenUsage } from './token-usage'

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

    let answer = ''
    try {
      for await (const event of streamChatReply(textOf(lastUserMessage), {
        threadId,
        regenerate,
        signal: abortSignal,
      })) {
        if (event.type === 'thread') {
          setCurrentThreadId(event.threadId)
          notifyChatThreadsChanged()
          continue
        }

        if (event.type === 'status') {
          setAgentStatus(event.status)
          continue
        }

        if (event.type === 'usage') {
          addTokenUsage(event.inputTokens, event.outputTokens)
          continue
        }

        answer += event.delta
        yield { content: [{ type: 'text', text: answer }] }
      }
    } finally {
      // A cancelled or failed run never reports a final status.
      if (getAgentStatus() !== 'completed') setAgentStatus('idle')
      // The backend saves the reply as the stream ends; refresh the history.
      notifyChatThreadsChanged()
    }
  },
}
