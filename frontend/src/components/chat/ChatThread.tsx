import { useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Button,
  Skeleton,
  Snackbar,
  Stack,
  Typography,
} from '@mui/material'
import {
  KeyboardArrowDownRounded,
  SendRounded,
  StopRounded,
} from '@mui/icons-material'
import {
  AuiIf,
  ComposerPrimitive,
  MessagePartPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
  type DataMessagePartProps,
  type ThreadMessage,
} from '@assistant-ui/react'
import { useAuth } from '../../auth/useAuth'
import { starterPromptsFor, type StarterPrompt } from '../../lib/agent-starters'
import type { ChatChart } from '../../lib/chat-charts'
import { MessageChart } from './MessageChart'
import { radii, popShadow, textAlpha } from '../../theme'
import { AvatarSquare } from '../common/AvatarSquare'
import { useAgentStatus } from '../../lib/chat-status'
import { useColorMode } from '../../lib/color-mode-context'
import { visuallyHidden } from '@mui/utils'
import { durations, prefersReducedMotion } from '../../lib/motion'
import { runThemeTransition } from '../../lib/theme-transition'
import {
  chatCommandsHelp,
  matchingChatCommands,
  resolveChatCommand,
  type ChatCommand,
} from '../../lib/chat-commands'
import { AgentStatus } from './AgentStatus'
import { MarkdownText } from './MarkdownText'
import { TypingDot } from '../TypingDot'
import {
  AssistantMessageActions,
  UserMessageActions,
} from './MessageActions'
import { Logo } from '../Logo'

const userBubble = {
  alignSelf: 'flex-end',
  backgroundColor: 'primary.main',
  color: 'primary.contrastText',
  // Logical corners, so the tail follows the text direction: the bubble keeps
  // a square corner on its trailing bottom edge in both LTR and RTL.
  borderStartStartRadius: `${radii.surface}px`,
  borderStartEndRadius: `${radii.surface}px`,
  borderEndStartRadius: `${radii.surface}px`,
  borderEndEndRadius: `${radii.subtle}px`,
  px: 2,
  py: 1.5,
  maxWidth: '82%',
} as const

const assistantBubble = {
  alignSelf: 'flex-start',
  backgroundColor: 'grey.50',
  color: 'text.primary',
  borderStartStartRadius: `${radii.surface}px`,
  borderStartEndRadius: `${radii.surface}px`,
  borderEndStartRadius: `${radii.subtle}px`,
  borderEndEndRadius: `${radii.surface}px`,
  px: 2,
  py: 1.5,
  // The bubble follows its text instead of spanning a fixed share of the row,
  // so a short reply has no empty band on the right. `textWrap: stable` keeps
  // the line breaks from changing on every streamed word.
  width: 'fit-content',
  maxWidth: '82%',
  textWrap: 'stable',
} as const

/** Text of the newest assistant reply, used by the `/copy` command. */
function lastAssistantText(messages: readonly ThreadMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message.role !== 'assistant') continue

    const text = message.content
      .filter((part) => part.type === 'text')
      .map((part) => part.text)
      .join('\n')
      .trim()
    if (text) return text
  }

  return ''
}

function MessageText() {
  const text = useAuiState((state) =>
    state.part.type === 'text' ? state.part.text : '',
  )
  const streaming = useAuiState(
    (state) => state.part.status?.type === 'running',
  )

  return (
    <>
      <MarkdownText text={text} streaming={streaming} />
      <MessagePartPrimitive.InProgress>
        <TypingDot sx={{ marginInlineStart: 0.5 }} />
      </MessagePartPrimitive.InProgress>
    </>
  )
}

function ChartPart({ data }: DataMessagePartProps<ChatChart>) {
  // Freeze the status at mount: a chart that arrives during the stream enters
  // with the reply, while a chart loaded from history is already complete and
  // must appear without animation.
  const streaming = useAuiState(
    (state) => state.message.status?.type === 'running',
  )
  const [animate] = useState(streaming)

  return <MessageChart chart={data} animate={animate} />
}

const messageParts = {
  Text: MessageText,
  data: { by_name: { chart: ChartPart } },
}

/** Inline form that replaces a user message while it is being edited. */
function UserEditComposer() {
  return (
    <MessagePrimitive.Root>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Box
          sx={{
            width: '82%',
            border: '1px solid',
            borderColor: (theme) => textAlpha(theme.palette.mode, 0.24),
            borderRadius: `${radii.surface}px`,
            backgroundColor: 'background.paper',
            px: 1.5,
            py: 1,
          }}
        >
          <ComposerPrimitive.Root>
            <ComposerPrimitive.Input
              autoFocus
              rows={2}
              aria-label="Edit message"
              style={{
                width: '100%',
                border: 0,
                resize: 'none',
                background: 'transparent',
                font: 'inherit',
                lineHeight: 1.6,
                color: 'inherit',
              }}
            />
            <Stack
              direction="row"
              spacing={1}
              sx={{ justifyContent: 'flex-end', mt: 1 }}
            >
              <ComposerPrimitive.Cancel
                render={<Button variant="text" size="small" />}
              >
                Cancel
              </ComposerPrimitive.Cancel>
              <ComposerPrimitive.Send
                render={<Button variant="contained" size="small" />}
              >
                Save
              </ComposerPrimitive.Send>
            </Stack>
          </ComposerPrimitive.Root>
        </Box>
      </Box>
    </MessagePrimitive.Root>
  )
}

function UserMessage() {
  const { session } = useAuth()
  const userName = session?.user.name.trim() || 'You'
  const isEditing = useAuiState((state) => state.message.composer.isEditing)
  if (isEditing) return <UserEditComposer />

  return (
    <MessagePrimitive.Root>
      <Stack
        direction="row"
        spacing={1.5}
        sx={{
          alignItems: 'flex-start',
          justifyContent: 'flex-end',
          // A question opens a new turn: the list keeps 8 px inside a
          // question/answer pair and 24 px before the next question.
          mt: 2,
          '&:hover .mira-message-actions, &:focus-within .mira-message-actions':
            {
              opacity: 1,
              pointerEvents: 'auto',
            },
        }}
      >
        <Stack sx={{ alignItems: 'flex-end', minWidth: 0, flex: 1 }}>
          <Typography
            variant="caption"
            component="p"
            sx={{
              mb: 0.5,
              mr: 0.5,
              color: 'text.secondary',
              fontWeight: 600,
            }}
          >
            {userName}
          </Typography>
          <Box sx={userBubble}>
            <MessagePrimitive.Parts components={messageParts} />
          </Box>
          <UserMessageActions />
        </Stack>
        <AvatarSquare>
          {userName.trim().charAt(0).toUpperCase() || 'Y'}
        </AvatarSquare>
      </Stack>
    </MessagePrimitive.Root>
  )
}

function AssistantMessage({ agentName }: { agentName: string }) {
  const message = useAuiState((state) => state.message)
  const status = useAgentStatus()
  // A reply may be charts only, so data parts count as content too.
  const hasContent = message.content.some(
    (part) =>
      (part.type === 'text' && part.text.trim() !== '') ||
      part.type === 'data',
  )
  const isRunning = message.status?.type === 'running'
  const isInterrupted =
    message.status?.type === 'incomplete' &&
    message.status.reason === 'cancelled'

  // Before the first token the bubble holds the agent status instead of text.
  const showStatus = !hasContent && status !== 'idle' && status !== 'completed'
  // Tool work can also start after some text; keep its status visible then.
  const showActivity =
    hasContent &&
    isRunning &&
    (status === 'searching' ||
      status === 'searching_documents' ||
      status === 'reading' ||
      status === 'fetching' ||
      status === 'querying' ||
      status === 'tool_calling')
  // An interrupted run that produced no content leaves nothing worth a bubble.
  if (!hasContent && (isInterrupted || (isRunning && !showStatus))) return null

  return (
    <MessagePrimitive.Root>
      <Stack
        direction="row"
        spacing={1.5}
        sx={{
          alignItems: 'flex-start',
          '&:hover .mira-message-actions, &:focus-within .mira-message-actions':
            {
              opacity: 1,
              pointerEvents: 'auto',
            },
        }}
      >
        <AvatarSquare>
          {agentName.trim().charAt(0).toUpperCase() || 'M'}
        </AvatarSquare>
        <Stack sx={{ alignItems: 'flex-start', minWidth: 0, flex: 1 }}>
          <Typography
            variant="caption"
            component="p"
            sx={{
              mb: 0.5,
              ml: 0.5,
              color: 'text.secondary',
              fontWeight: 600,
            }}
          >
            {agentName}
          </Typography>
          <Box sx={assistantBubble}>
            {hasContent ? (
              <>
                {showActivity && (
                  <Box sx={{ mb: 1 }}>
                    <AgentStatus />
                  </Box>
                )}
                <MessagePrimitive.Parts components={messageParts} />
                {isInterrupted && (
                  <Typography
                    variant="caption"
                    component="p"
                    sx={{ mt: 1, color: 'text.secondary' }}
                  >
                    Interrupted
                  </Typography>
                )}
              </>
            ) : (
              <AgentStatus />
            )}
          </Box>
          {hasContent && <AssistantMessageActions />}
        </Stack>
      </Stack>
    </MessagePrimitive.Root>
  )
}

function EmptyThread({
  agentId,
  starters,
}: {
  agentId?: string | null | undefined
  /** Custom starters; built-in and general chats fall back to the catalogue. */
  starters?: readonly StarterPrompt[] | undefined
}) {
  const shown = starters ?? starterPromptsFor(agentId)
  return (
    <ThreadPrimitive.Empty>
      <Stack
        spacing={2}
        sx={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          px: { xs: 3, md: 6 },
          py: { xs: 4, md: 5 },
          textAlign: 'center',
        }}
      >
        <Logo fontSize="2.5rem" />
        <Box sx={{ maxWidth: 420 }}>
          <Typography variant="h3" component="h1">
            Ready when you are
          </Typography>
        </Box>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
            gap: 1,
            width: '100%',
            maxWidth: 520,
            mt: 1,
          }}
        >
          {shown.map(({ icon: Icon, label, prompt }) => (
            <ThreadPrimitive.Suggestion
              key={label}
              prompt={prompt}
              send
              render={
                <Button
                  variant="outlined"
                  startIcon={<Icon />}
                  sx={{
                    justifyContent: 'flex-start',
                    px: 2,
                    textAlign: 'start',
                    color: 'text.primary',
                  }}
                />
              }
            >
              {label}
            </ThreadPrimitive.Suggestion>
          ))}
        </Box>
      </Stack>
    </ThreadPrimitive.Empty>
  )
}

function CommandMenu({
  commands,
  activeName,
  onSelect,
  onHover,
}: {
  commands: readonly ChatCommand[]
  activeName: string | null
  onSelect: (command: ChatCommand) => void
  onHover: (command: ChatCommand) => void
}) {
  return (
    <Box
      role="group"
      aria-label="Chat commands"
      sx={{
        // Float above the composer: opening the menu must not move the thread.
        // The offsets match the composer's own padding, so the menu lines up
        // with the edges of the input field above it.
        position: 'absolute',
        insetInlineStart: { xs: 2, md: 3 },
        insetInlineEnd: { xs: 2, md: 3 },
        bottom: '100%',
        zIndex: 2,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: `${radii.control}px`,
        backgroundColor: 'background.paper',
        boxShadow: (theme) => popShadow(theme.palette.mode),
        overflow: 'hidden',
      }}
    >
      {commands.map((command, index) => (
        <Box
          key={command.name}
          component="button"
          type="button"
          aria-current={command.name === activeName ? 'true' : undefined}
          // Keep the caret in the composer while picking with the mouse.
          onMouseDown={(event) => event.preventDefault()}
          onMouseEnter={() => onHover(command)}
          onClick={() => onSelect(command)}
          sx={{
            display: 'flex',
            alignItems: 'baseline',
            gap: 1.5,
            width: '100%',
            minHeight: 44,
            px: 2,
            py: 1,
            border: 0,
            borderTop: index === 0 ? 0 : '1px solid',
            borderColor: 'divider',
            backgroundColor:
              command.name === activeName ? 'action.selected' : 'transparent',
            font: 'inherit',
            textAlign: 'start',
            cursor: 'pointer',
            '&:hover': { backgroundColor: 'action.hover' },
          }}
        >
          <Typography
            component="span"
            variant="body2"
            sx={{ minWidth: 64, fontWeight: 600, color: 'primary.main' }}
          >
            /{command.name}
          </Typography>
          <Typography
            component="span"
            variant="caption"
            sx={{ color: 'text.secondary' }}
          >
            {command.description}
          </Typography>
        </Box>
      ))}
    </Box>
  )
}

function Composer({
  onNewConversation,
  disabled = false,
}: {
  onNewConversation?: (() => void) | undefined
  disabled?: boolean | undefined
}) {
  const aui = useAui()
  const navigate = useNavigate()
  const { mode, setPreference } = useColorMode()
  const composerRef = useRef<HTMLDivElement>(null)
  const text = useAuiState((state) => state.thread.composer.text)
  const [notice, setNotice] = useState<string | null>(null)
  const [highlighted, setHighlighted] = useState<string | null>(null)
  const matchingCommands = matchingChatCommands(text)
  const activeCommandName =
    matchingCommands.find((command) => command.name === highlighted)?.name ??
    matchingCommands[0]?.name ??
    null

  const appendAssistant = (message: string) => {
    aui.thread.append({
      role: 'assistant',
      content: [{ type: 'text', text: message }],
    })
  }

  const runCommand = (command: ChatCommand) => {
    aui.thread.composer().setText('')

    switch (command.name) {
      case 'clear':
        if (aui.thread.getState().isRunning) aui.thread.cancelRun()
        aui.thread.reset()
        // The next message starts a new saved conversation.
        onNewConversation?.()
        return
      case 'help':
        appendAssistant(chatCommandsHelp())
        return
      case 'stop':
        if (aui.thread.getState().isRunning) aui.thread.cancelRun()
        else appendAssistant('Nothing is running right now.')
        return
      case 'copy': {
        const reply = lastAssistantText(aui.thread.getState().messages)
        if (!reply) {
          appendAssistant('There is no reply to copy yet.')
          return
        }
        if (!navigator.clipboard) {
          appendAssistant('The clipboard is not available in this browser.')
          return
        }
        void navigator.clipboard.writeText(reply).then(
          () => setNotice('Last reply copied to the clipboard.'),
          () =>
            appendAssistant('The reply could not be copied to the clipboard.'),
        )
        return
      }
      case 'dark':
      case 'light': {
        if (mode === command.name) {
          appendAssistant(`The ${command.name} theme is already on.`)
          return
        }
        // Reuse the same circular reveal as the header toggle, growing from
        // the composer the command was typed in.
        const rect = composerRef.current?.getBoundingClientRect()
        runThemeTransition(
          () => setPreference(command.name),
          rect
            ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
            : undefined,
        )
        return
      }
      case 'usage':
        navigate('/dashboard/usage')
        return
      case 'analytics':
        navigate('/dashboard/admin/analytics')
        return
      case 'agents':
        navigate('/dashboard/documents/agents')
        return
      case 'projects':
        navigate('/dashboard/documents/projects')
        return
      case 'settings':
        navigate('/dashboard/settings')
        return
    }
  }

  /**
   * Runs slash commands before assistant-ui turns the draft into a message.
   * Returns whether the draft was consumed as a command.
   */
  const handleCommand = (event: { preventDefault(): void }): boolean => {
    const draft = text.trim()
    // A lone slash only opens the command menu; Enter should not send it.
    if (draft === '/') {
      event.preventDefault()
      // After Tab picked an entry, Enter runs that pick.
      if (highlighted) {
        const picked = matchingCommands.find(
          (command) => command.name === highlighted,
        )
        if (picked) runCommand(picked)
      }
      return true
    }

    const resolution = resolveChatCommand(text)
    if (!resolution) return false

    event.preventDefault()
    if (resolution.type === 'unknown') {
      // The typed prefix matches more than one command: Enter takes the
      // highlighted entry instead of reporting the draft as unknown.
      const highlightedCommand =
        matchingCommands.find((command) => command.name === highlighted) ??
        matchingCommands[0]
      if (highlightedCommand) {
        runCommand(highlightedCommand)
        return true
      }

      aui.thread.composer().setText('')
      appendAssistant(
        `Unknown command ${resolution.input}. Type /help to see the available commands.`,
      )
      return true
    }

    runCommand(resolution.command)
    return true
  }

  /**
   * Tab picks from the open command menu. It cycles the highlight when the
   * prefix matches several commands, and runs the only match at once.
   */
  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) {
      return
    }
    if (disabled || matchingCommands.length === 0) return

    const only = matchingCommands.length === 1
    // Shift+Tab walks backwards; with a single match it keeps the normal
    // focus move so the user can still leave the composer.
    if (only && event.shiftKey) return

    event.preventDefault()
    if (only) {
      runCommand(matchingCommands[0])
      return
    }

    const current = matchingCommands.findIndex(
      (command) => command.name === activeCommandName,
    )
    const step = event.shiftKey ? -1 : 1
    const nextIndex =
      current === -1
        ? step === 1
          ? 0
          : matchingCommands.length - 1
        : (current + step + matchingCommands.length) %
          matchingCommands.length
    setHighlighted(matchingCommands[nextIndex].name)
  }

  return (
    <Box
      ref={composerRef}
      sx={{
        position: 'relative',
        px: { xs: 2, md: 3 },
        pt: 2,
        pb: { xs: 2, md: 3 },
        '& form': {
          display: 'flex',
          alignItems: 'flex-end',
          gap: 1,
          paddingInlineStart: 2,
          paddingInlineEnd: 1,
          py: 1,
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: `${radii.control}px`,
          backgroundColor: 'background.paper',
          transition: `border-color ${durations.hover}ms ease`,
          '&:focus-within': {
            borderColor: (theme) => textAlpha(theme.palette.mode, 0.3),
          },
        },
        '& textarea': {
          flex: 1,
          minWidth: 0,
          py: 1,
          border: 0,
          resize: 'none',
          background: 'transparent',
          font: 'inherit',
          lineHeight: 1.6,
          color: 'text.primary',
          '&::placeholder': { color: 'text.secondary', opacity: 1 },
        },
        '& form button': {
          position: 'relative',
          width: 40,
          height: 40,
          flexShrink: 0,
          display: 'grid',
          placeItems: 'center',
          border: 0,
          borderRadius: `${radii.control}px`,
          backgroundColor: 'primary.main',
          color: 'primary.contrastText',
          cursor: 'pointer',
          transition: `background-color ${durations.hover}ms ease, color ${durations.hover}ms ease`,
          // 40 px is the visual size; the hit area stays a 44 px touch target.
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: -2,
          },
          '&:hover:not(:disabled)': { backgroundColor: 'primary.dark' },
          '&:disabled': {
            backgroundColor: (theme) =>
              textAlpha(theme.palette.mode, 0.08),
            color: 'text.secondary',
            cursor: 'default',
          },
        },
      }}
    >
      {matchingCommands.length > 0 && !disabled && (
        <CommandMenu
          commands={matchingCommands}
          activeName={activeCommandName}
          onSelect={runCommand}
          onHover={(command) => setHighlighted(command.name)}
        />
      )}
      <ComposerPrimitive.Root
        onSubmit={(event) => {
          handleCommand(event)
        }}
      >
        <ComposerPrimitive.Input
          placeholder="Ask Mira anything…"
          aria-label="Message Mira"
          rows={1}
          maxRows={6}
          disabled={disabled}
          onKeyDown={handleComposerKeyDown}
        />
        <AuiIf condition={(state) => state.thread.isRunning}>
          <ComposerPrimitive.Cancel aria-label="Stop generating">
            <StopRounded fontSize="small" />
          </ComposerPrimitive.Cancel>
        </AuiIf>
        <AuiIf condition={(state) => !state.thread.isRunning}>
          <ComposerPrimitive.Send
            aria-label="Send message"
            disabled={disabled}
            onClickCapture={(event) => {
              // The send button calls the runtime directly, not the form.
              if (!handleCommand(event)) return
              event.stopPropagation()
            }}
          >
            <SendRounded fontSize="small" />
          </ComposerPrimitive.Send>
        </AuiIf>
      </ComposerPrimitive.Root>
      <Typography
        variant="caption"
        component="p"
        sx={{ mt: 1, color: 'text.secondary' }}
      >
        Type / for commands.
      </Typography>
      <Snackbar
        open={notice !== null}
        autoHideDuration={durations.notice}
        onClose={() => setNotice(null)}
        message={notice}
      />
    </Box>
  )
}

/**
 * Placeholder turns for a saved conversation that is still being read from
 * the API. Shapes copy the real message geometry (right-aligned compact user
 * bubbles, avatar plus wide assistant bubbles), so the list does not jump when
 * the messages arrive and no spinner replaces the conversation.
 */
function ThreadSkeleton() {
  const animation = prefersReducedMotion() ? false : 'wave'
  const turns = [
    { userWidth: '48%', userLines: 1, assistantWidth: '72%', assistantLines: 2 },
    { userWidth: '34%', userLines: 1, assistantWidth: '58%', assistantLines: 1 },
  ] as const

  return (
    <Stack aria-busy="true" spacing={3} sx={{ flex: 1, pt: 0.5 }}>
      {turns.map((turn) => (
        <Stack key={turn.assistantWidth} spacing={2}>
          <Skeleton
            variant="rounded"
            animation={animation}
            width={turn.userWidth}
            height={turn.userLines * 24 + 24}
            sx={{
              alignSelf: 'flex-end',
              borderRadius: `${radii.surface}px`,
              borderEndEndRadius: `${radii.subtle}px`,
              backgroundColor: 'action.hover',
            }}
          />
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
            <Skeleton
              variant="rounded"
              animation={animation}
              width={32}
              height={32}
              sx={{
                flexShrink: 0,
                borderRadius: `${radii.control}px`,
                backgroundColor: 'action.hover',
              }}
            />
            <Skeleton
              variant="rounded"
              animation={animation}
              width={turn.assistantWidth}
              height={turn.assistantLines * 24 + 24}
              sx={{
                borderRadius: `${radii.surface}px`,
                borderEndStartRadius: `${radii.subtle}px`,
                backgroundColor: 'action.hover',
              }}
            />
          </Stack>
        </Stack>
      ))}
      <Typography
        variant="caption"
        role="status"
        sx={visuallyHidden}
      >
        Loading conversation…
      </Typography>
    </Stack>
  )
}

/** Distance from the bottom, in pixels, that brings the "latest" control back into view. */
const JUMP_DISTANCE = 160

/** Chat panel body: message list plus composer, built from assistant-ui primitives. */
export function ChatThread({
  onNewConversation,
  loading = false,
  agentName = 'Mira',
  agentId,
  starters,
}: {
  onNewConversation?: (() => void) | undefined
  loading?: boolean | undefined
  /** Agent label shown above each assistant bubble. */
  agentName?: string | undefined
  /** Marketplace id of the selected agent; picks the empty-thread starters. */
  agentId?: string | null | undefined
  /** User-built agent starters; omitted for built-in agents. */
  starters?: readonly StarterPrompt[] | undefined
}) {
  const viewportRef = useRef<HTMLDivElement>(null)
  // Only a deliberate scroll up reveals the control; a stray pixel does not.
  const [awayFromBottom, setAwayFromBottom] = useState(false)

  const handleViewportScroll = () => {
    const node = viewportRef.current
    if (!node) return
    setAwayFromBottom(
      node.scrollHeight - node.scrollTop - node.clientHeight > JUMP_DISTANCE,
    )
  }

  return (
    <Box sx={{ flex: 1, minHeight: 0 }}>
      <ThreadPrimitive.Root
        style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
      >
        <Box
          sx={{
            position: 'relative',
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <ThreadPrimitive.Viewport
            ref={viewportRef}
            onScroll={handleViewportScroll}
            autoScroll
            style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}
          >
            <Box
              sx={{
                minHeight: '100%',
                display: 'flex',
                flexDirection: 'column',
                px: { xs: 2, md: 3 },
                pt: { xs: 3, md: 4 },
              }}
            >
              {loading ? (
                <ThreadSkeleton />
              ) : (
                <>
                  <EmptyThread agentId={agentId} starters={starters} />
                  <Stack spacing={1}>
                    <ThreadPrimitive.Messages>
                      {({ message }) =>
                        message.role === 'user' ? (
                          <UserMessage />
                        ) : (
                          <AssistantMessage agentName={agentName} />
                        )
                      }
                    </ThreadPrimitive.Messages>
                  </Stack>
                </>
              )}
            </Box>
          </ThreadPrimitive.Viewport>
          {awayFromBottom && (
            <ThreadPrimitive.ScrollToBottom
              behavior="smooth"
              render={
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<KeyboardArrowDownRounded />}
                  aria-label="Jump to the latest message"
                  sx={{
                    position: 'absolute',
                    bottom: 12,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    borderRadius: 999,
                    textTransform: 'none',
                    boxShadow: (theme) => popShadow(theme.palette.mode),
                    backgroundColor: 'background.paper',
                    color: 'text.primary',
                    '&:hover': { backgroundColor: 'action.hover' },
                  }}
                >
                  Latest
                </Button>
              }
            />
          )}
        </Box>
        <Composer onNewConversation={onNewConversation} disabled={loading} />
      </ThreadPrimitive.Root>
    </Box>
  )
}
