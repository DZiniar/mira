import type { PropsWithChildren } from 'react'
import {
  AssistantRuntimeProvider,
  useLocalRuntime,
  type ThreadMessageLike,
} from '@assistant-ui/react'
import { miraChatModel } from '../../lib/chat-model'

type ChatProviderProps = PropsWithChildren<{
  /** Saved messages of an opened conversation, loaded once on mount. */
  initialMessages?: readonly ThreadMessageLike[] | undefined
}>

/** Owns the assistant-ui runtime for the dashboard chat panel. */
export function ChatProvider({
  children,
  initialMessages,
}: ChatProviderProps) {
  const runtime = useLocalRuntime(miraChatModel, { initialMessages })

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {children}
    </AssistantRuntimeProvider>
  )
}
