import { useEffect, useState } from 'react'
import {
  Box,
  Button,
  Container,
  IconButton,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import { ArrowBackRounded } from '@mui/icons-material'
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type { ThreadMessageLike } from '@assistant-ui/react'
import type { Theme } from '@mui/material/styles'
import { cardShadow, radii } from '../theme'
import { ChatProvider } from '../components/chat/ChatProvider'
import { ChatThread } from '../components/chat/ChatThread'
import { ChatThreadActions } from '../components/chat/ChatThreadActions'
import { TokenUsage } from '../components/chat/TokenUsage'
import { Logo } from '../components/Logo'
import { agentName } from '../lib/agents'
import { startersForCustomAgent } from '../lib/agent-starters'
import { useUserAgents } from '../lib/user-agents'
import { toMessageParts } from '../lib/chat-charts'
import { setSelectedAgentId } from '../lib/chat-agent'
import { setSelectedProjectId } from '../lib/chat-project'
import { useEnterMotion } from '../lib/motion'
import {
  fetchChatThread,
  MIN_LOADING_MS,
  setCurrentThreadId,
  useChatThreads,
  useCurrentChatThreadId,
  type ChatThreadDetail,
} from '../lib/chat-threads'

/** Saved messages in the shape `useLocalRuntime` accepts for hydration. */
function toInitialMessages(thread: ChatThreadDetail): ThreadMessageLike[] {
  return thread.messages.map((message) => ({
    id: message.id,
    role: message.role,
    createdAt: new Date(message.createdAt),
    content: toMessageParts(message.content, message.charts),
    // Carry the stored id and feedback into the message so the actions under
    // the bubble can update the right row.
    metadata: {
      custom: {
        messageId: message.id,
        rating: message.rating,
        reported: message.reported,
      },
    },
    ...(message.role === 'assistant'
      ? { status: { type: 'complete' as const, reason: 'stop' as const } }
      : {}),
  }))
}

/**
 * Conversation title in the top bar. The parent keys it by text, so switching
 * threads remounts it and the enter motion replays the short slide-in.
 */
function TitleReveal({ title }: { title: string }) {
  const ref = useEnterMotion<HTMLParagraphElement>()

  return (
    <Typography
      ref={ref}
      component="p"
      noWrap
      // The header is one line, so a long title is cut: keep the full text
      // reachable from the same element.
      title={title}
      sx={{
        flex: 1,
        minWidth: 0,
        fontSize: '0.9375rem',
        color: 'text.secondary',
      }}
    >
      {title}
    </Typography>
  )
}

export function Dashboard() {
  const {
    threadId: routeThreadId,
    projectId: routeProjectId,
  } = useParams<{ threadId: string; projectId: string }>()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  // The marketplace opens the chat with `?agent=<id>`; the id is attached to
  // the thread when its first message creates it.
  const requestedAgentId = searchParams.get('agent')
  const [loadedThread, setLoadedThread] = useState<ChatThreadDetail | null>(null)
  const [failedThreadId, setFailedThreadId] = useState<string | null>(null)
  const [newConversationKey, setNewConversationKey] = useState(0)
  const currentThreadId = useCurrentChatThreadId()
  const { threads } = useChatThreads()
  const { agents: userAgents, loading: agentsLoading } = useUserAgents()
  // A `?agent=ua_…` id is only accepted once the list confirms it belongs to
  // this user; a foreign or stale id is ignored and the chat opens as general.
  const requestedCustomAgent =
    requestedAgentId?.startsWith('ua_') === true &&
    userAgents.some((agent) => agent.id === requestedAgentId)
  const requestedCustomPending =
    requestedAgentId?.startsWith('ua_') === true && agentsLoading
  const effectiveRequestedAgentId =
    requestedAgentId?.startsWith('ua_') && !requestedCustomAgent
      ? null
      : requestedAgentId

  // A new conversation sends the picked agent with its first message; saved
  // threads already carry the agent they were started with. Wait for the agent
  // list before trusting a custom id, so a foreign id never reaches the API.
  useEffect(() => {
    if (requestedCustomPending) return
    setSelectedAgentId(effectiveRequestedAgentId)
  }, [effectiveRequestedAgentId, requestedCustomPending])

  // A conversation started from a project is saved inside that project; the
  // adapter reads the id outside React, so it is mirrored into a store.
  useEffect(() => {
    setSelectedProjectId(routeProjectId ?? null)
  }, [routeProjectId])

  // The route owns which conversation is open: `/dashboard` is a new one and
  // `/dashboard/chats/:id` loads a saved thread from the sidebar.
  useEffect(() => {
    if (!routeThreadId) {
      setCurrentThreadId(null)
      return
    }

    let cancelled = false
    let timer: number | undefined
    const startedAt = performance.now()

    fetchChatThread(routeThreadId).then(
      (thread) => {
        if (cancelled) return
        // A project route only opens conversations saved in that project.
        if (routeProjectId && thread.projectId !== routeProjectId) {
          setFailedThreadId(routeThreadId)
          setCurrentThreadId(null)
          return
        }
        const show = () => {
          if (cancelled) return
          setLoadedThread(thread)
          setFailedThreadId(null)
          setCurrentThreadId(thread.id)
        }
        const remaining = MIN_LOADING_MS - (performance.now() - startedAt)
        if (remaining <= 0) {
          show()
          return
        }
        timer = window.setTimeout(show, remaining)
      },
      () => {
        if (cancelled) return
        setFailedThreadId(routeThreadId)
        setCurrentThreadId(null)
      },
    )

    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [routeThreadId, routeProjectId])

  const isThreadRoute = Boolean(routeThreadId)
  const thread = loadedThread?.id === routeThreadId ? loadedThread : null
  const loadingThread =
    isThreadRoute && !thread && failedThreadId !== routeThreadId
  const threadError =
    isThreadRoute && failedThreadId === routeThreadId
      ? 'This conversation could not be opened.'
      : null

  const startNewConversation = () => {
    setCurrentThreadId(null)
    setNewConversationKey((key) => key + 1)
    if (routeThreadId) {
      navigate(
        routeProjectId
          ? `/dashboard/documents/projects/${routeProjectId}/chat`
          : '/dashboard',
      )
    }
  }

  // While a saved thread loads, do not show actions for the previous one.
  const displayThreadId = loadingThread ? null : currentThreadId
  const activeSummary = threads.find(
    (candidate) => candidate.id === displayThreadId,
  )
  const title = thread?.title ?? activeSummary?.title ?? ''
  // A saved thread knows its own agent; a new one shows the marketplace pick.
  const selectedAgentId = thread
    ? thread.agentId
    : effectiveRequestedAgentId
  const customAgent = selectedAgentId?.startsWith('ua_')
    ? userAgents.find((agent) => agent.id === selectedAgentId)
    : undefined
  // A saved thread carries the stored name, so it still shows after archive.
  // Built-in ids fall back to the static catalogue, and the uuid never shows.
  const agentLabel =
    thread?.agentName ??
    customAgent?.name ??
    agentName(selectedAgentId) ??
    'Mira'
  const starters =
    customAgent && customAgent.starters.length > 0
      ? startersForCustomAgent(customAgent.starters)
      : undefined
  // Keep the mounted runtime (and the composer inside it) while the next
  // conversation loads; only swap it once the new thread is ready.
  const providerKey =
    thread?.id ??
    (routeThreadId && loadedThread
      ? loadedThread.id
      : `new-${newConversationKey}`)

  return (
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
          flexDirection: 'column',
          minWidth: 0,
          minHeight: { xs: 480, md: 0 },
          overflow: 'hidden',
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: `${radii.surface}px`,
          backgroundColor: 'background.paper',
          boxShadow: (theme: Theme) => cardShadow(theme.palette.mode),
        }}
      >
        <Stack
          direction="row"
          // Three groups in the bar: wordmark + title, thread actions, token
          // spend. The gap between groups is twice the gap inside the first
          // one, so the title does not read as part of the action buttons.
          spacing={2}
          sx={{
            alignItems: 'center',
            minHeight: 64,
            px: { xs: 2, md: 3 },
            py: 1.5,
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            sx={{ flex: 1, minWidth: 0, alignItems: 'center' }}
          >
            {routeProjectId && (
              <IconButton
                component={RouterLink}
                to={`/dashboard/documents/projects/${routeProjectId}`}
                aria-label="Back to project"
                size="small"
                sx={{ flexShrink: 0, width: 44, height: 44 }}
              >
                <ArrowBackRounded fontSize="small" />
              </IconButton>
            )}
            <Box sx={{ flexShrink: 0, display: 'flex' }}>
              <Logo fontSize="1.375rem" />
            </Box>
            {title && <TitleReveal key={title} title={title} />}
          </Stack>

          <ChatThreadActions
            key={displayThreadId ?? 'new'}
            threadId={displayThreadId}
            title={title || 'Mira conversation'}
          />

          <TokenUsage />
        </Stack>

        {threadError ? (
          <Stack
            spacing={2}
            sx={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              px: 3,
              textAlign: 'center',
            }}
          >
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {threadError}
            </Typography>
            <Button variant="outlined" onClick={startNewConversation}>
              Start a new conversation
            </Button>
          </Stack>
        ) : (
          <ChatProvider
            key={providerKey}
            initialMessages={thread ? toInitialMessages(thread) : undefined}
          >
            <ChatThread
              onNewConversation={startNewConversation}
              loading={loadingThread}
              agentName={agentLabel}
              agentId={selectedAgentId}
              starters={starters}
            />
          </ChatProvider>
        )}
      </Paper>
    </Container>
  )
}
