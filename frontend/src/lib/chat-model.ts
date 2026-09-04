import type { ChatModelAdapter, ThreadMessage } from '@assistant-ui/react'
import { streamChatReply } from './chat'

function textOf(message: ThreadMessage | undefined): string {
  if (!message || !('content' in message)) return ''
  return message.content
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n')
}

/**
 * assistant-ui model adapter backed by our API. The runtime expects each update
 * to carry the full answer so far, not just the latest delta.
 */
export const miraChatModel: ChatModelAdapter = {
  async *run({ messages, abortSignal }) {
    const lastUserMessage = [...messages]
      .reverse()
      .find((message) => message.role === 'user')

    let answer = ''
    for await (const chunk of streamChatReply(
      textOf(lastUserMessage),
      abortSignal,
    )) {
      answer += chunk
      yield { content: [{ type: 'text', text: answer }] }
    }
  },
}
