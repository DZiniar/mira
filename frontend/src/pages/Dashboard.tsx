import { useEffect, useRef, useState } from 'react'
import {
  Box,
  Container,
  Drawer,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import { AddCommentOutlined, HistoryRounded } from '@mui/icons-material'
import type { ThreadMessageLike } from '@assistant-ui/react'
import { radii } from '../theme'
import { ChatProvider } from '../components/chat/ChatProvider'
import { ChatThread } from '../components/chat/ChatThread'
import { ChatThreadActions } from '../components/chat/ChatThreadActions'
import { RecentThreads } from '../components/chat/RecentThreads'
import { TokenUsage } from '../components/chat/TokenUsage'
import { Logo } from '../components/Logo'
import {
  fetchChatThread,
  fetchChatThreads,
  setCurrentThreadId,
  useChatThreadsRevision,
  useCurrentChatThreadId,
  type ChatThreadDetail,
  type ChatThreadSummary,
} from '../lib/chat-threads'

/** Saved messages in the shape `useLocalRuntime` accepts for hydration. */
function toInitialMessages(thread: ChatThreadDetail): ThreadMessageLike[] {
  return thread.messages.map((message) => ({
    id: message.id,
    role: message.role,
    createdAt: new Date(message.createdAt),
    content: [{ type: 'text', text: message.content }],
    ...(message.role === 'assistant'
      ? { status: { type: 'complete' as const, reason: 'stop' as const } }
      : {}),
  }))
}

export function Dashboard() {
  const [threads, setThreads] = useState<ChatThreadSummary[]>([])
  const [selectedThread, setSelectedThread] =
    useState<ChatThreadDetail | null>(null)
  const [loadingThreadId, setLoadingThreadId] = useState<string | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [newConversationKey, setNewConversationKey] = useState(0)
  const [recentOpen, setRecentOpen] = useState(false)
  const revision = useChatThreadsRevision()
  const currentThreadId = useCurrentChatThreadId()
  const openRequest = useRef(0)

  // The panel always opens as a new conversation; a thread left over from an
  // earlier visit must not receive the first message.
  useEffect(() => {
    setCurrentThreadId(null)
  }, [])

  // A new thread or a saved reply bumps the revision; refetch the list.
  useEffect(() => {
    let cancelled = false

    fetchChatThreads().then(
      (next) => {
        if (cancelled) return
        setThreads(next)
        setHistoryError(null)
      },
      () => {
        if (!cancelled) {
          setHistoryError('Could not load recent conversations.')
        }
      },
    )

    return () => {
      cancelled = true
    }
  }, [revision])

  const startNewConversation = () => {
    openRequest.current += 1
    setRecentOpen(false)
    setLoadingThreadId(null)
    setSelectedThread(null)
    setCurrentThreadId(null)
    // A fresh runtime: clears the thread and drops the previous conversation.
    setNewConversationKey((key) => key + 1)
  }

  const openThread = (threadId: string) => {
    setRecentOpen(false)
    // Already open; the runtime holds the messages.
    if (threadId === currentThreadId && !historyError) return

    const request = openRequest.current + 1
    openRequest.current = request
    setLoadingThreadId(threadId)

    fetchChatThread(threadId).then(
      (thread) => {
        if (openRequest.current !== request) return
        setSelectedThread(thread)
        setCurrentThreadId(thread.id)
        setLoadingThreadId(null)
        setHistoryError(null)
      },
      () => {
        if (openRequest.current !== request) return
        setLoadingThreadId(null)
        setHistoryError('Could not open that conversation.')
      },
    )
  }

  const activeSummary = threads.find(
    (thread) => thread.id === currentThreadId,
  )
  const title = selectedThread?.title ?? activeSummary?.title ?? ''
  const providerKey = selectedThread
    ? selectedThread.id
    : `new-${newConversationKey}`

  const recentList = {
    threads,
    activeThreadId: currentThreadId,
    loadingThreadId,
    error: historyError,
    onSelect: openThread,
    onNew: startNewConversation,
  }

  return (
    <>
      <Container
        maxWidth="lg"
        component="main"
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          py: { xs: 2, md: 4 },
        }}
      >
        <Paper
          elevation={0}
          sx={{
            flex: 1,
            display: 'flex',
            minWidth: 0,
            minHeight: { xs: 480, md: 0 },
            overflow: 'hidden',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: `${radii.surface}px`,
            backgroundColor: 'background.paper',
            boxShadow:
              '0 1px 2px rgba(33, 29, 23, 0.04), 0 28px 64px -36px rgba(33, 29, 23, 0.24)',
          }}
        >
          <Box
            component="aside"
            sx={{
              display: { xs: 'none', md: 'block' },
              width: 248,
              flexShrink: 0,
              minHeight: 0,
              borderInlineEnd: '1px solid',
              borderColor: 'divider',
            }}
          >
            <RecentThreads {...recentList} />
          </Box>

          <Box
            sx={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Stack
              direction="row"
              spacing={1.5}
              sx={{
                alignItems: 'center',
                px: { xs: 2, md: 3 },
                py: 2,
                borderBottom: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Stack
                direction="row"
                spacing={1.5}
                sx={{ flex: 1, minWidth: 0, alignItems: 'center' }}
              >
                <Box sx={{ flexShrink: 0, display: 'flex' }}>
                  <Logo fontSize="1.375rem" />
                </Box>
                {title && (
                  <Typography
                    key={title}
                    component="p"
                    noWrap
                    sx={{
                      flex: 1,
                      minWidth: 0,
                      fontSize: '0.9375rem',
                      color: 'text.secondary',
                      animation: 'mira-title-in 240ms ease-out',
                    }}
                  >
                    {title}
                  </Typography>
                )}
              </Stack>

              <ChatThreadActions
                key={currentThreadId ?? 'new'}
                threadId={currentThreadId}
                title={title || 'Mira conversation'}
              />

              <Stack
                direction="row"
                spacing={0.5}
                sx={{ alignItems: 'center', display: { xs: 'flex', md: 'none' } }}
              >
                <Tooltip title="Recent conversations">
                  <IconButton
                    aria-label="Open recent conversations"
                    onClick={() => setRecentOpen(true)}
                    sx={{ color: 'text.secondary' }}
                  >
                    <HistoryRounded fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Start a new conversation">
                  <IconButton
                    aria-label="Start a new conversation"
                    onClick={startNewConversation}
                    sx={{ color: 'text.secondary' }}
                  >
                    <AddCommentOutlined fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>

              <TokenUsage />
            </Stack>

            {loadingThreadId && <LinearProgress sx={{ height: 2 }} />}

            <ChatProvider
              key={providerKey}
              initialMessages={
                selectedThread ? toInitialMessages(selectedThread) : undefined
              }
            >
              <ChatThread onNewConversation={startNewConversation} />
            </ChatProvider>
          </Box>
        </Paper>
      </Container>

      <Drawer
        variant="temporary"
        anchor="left"
        open={recentOpen}
        onClose={() => setRecentOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{ display: { xs: 'block', md: 'none' } }}
        slotProps={{
          paper: {
            sx: {
              width: 280,
              backgroundColor: 'background.default',
              backgroundImage: 'none',
            },
          },
        }}
      >
        <RecentThreads {...recentList} />
      </Drawer>
    </>
  )
}
