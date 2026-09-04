import type { PropsWithChildren } from 'react'
import { AssistantRuntimeProvider, useLocalRuntime } from '@assistant-ui/react'
import { miraChatModel } from '../../lib/chat-model'

/** Owns the assistant-ui runtime for the dashboard chat panel. */
export function ChatProvider({ children }: PropsWithChildren) {
  const runtime = useLocalRuntime(miraChatModel)

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {children}
    </AssistantRuntimeProvider>
  )
}
