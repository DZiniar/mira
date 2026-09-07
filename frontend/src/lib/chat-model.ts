import type { ChatModelAdapter, ThreadMessage } from '@assistant-ui/react'
import { streamChatReply } from './chat'
import { getAgentStatus, setAgentStatus } from './chat-status'
import { addTokenUsage } from './token-usage'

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
 * not message content: they go to the agent status store instead.
 */
export const miraChatModel: ChatModelAdapter = {
  async *run({ messages, abortSignal }) {
    const lastUserMessage = [...messages]
      .reverse()
      .find((message) => message.role === 'user')

    let answer = ''
    try {
      for await (const event of streamChatReply(
        textOf(lastUserMessage),
        abortSignal,
      )) {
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
    }
  },
}
