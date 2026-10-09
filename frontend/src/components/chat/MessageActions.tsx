import { useState, type ReactNode } from 'react'
import { DialogFooter, DialogHeader } from '../common/DialogParts'
import { durations } from '../../lib/motion'
import { createPortal } from 'react-dom'
import {
  Button,
  Dialog,
  DialogContent,
  FormControl,
  FormControlLabel,
  FormLabel,
  IconButton,
  Radio,
  RadioGroup,
  Snackbar,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import {
  CheckRounded,
  ChevronLeftRounded,
  ChevronRightRounded,
  ContentCopyRounded,
  EditOutlined,
  FlagOutlined,
  FlagRounded,
  RefreshRounded,
  ThumbDownOutlined,
  ThumbDownRounded,
  ThumbUpOutlined,
  ThumbUpRounded,
} from '@mui/icons-material'
import {
  ActionBarPrimitive,
  BranchPickerPrimitive,
  useAuiState,
} from '@assistant-ui/react'
import { requestChatRegeneration } from '../../lib/chat-model'
import {
  chatReportReasons,
  rateChatMessage,
  reportChatMessage,
  type ChatMessageFeedback,
  type ChatReportReason,
} from '../../lib/chat-feedback'
import type { ChatMessageRating } from '../../lib/chat-threads'
import { radii } from '../../theme'

const actionButton = {
  position: 'relative',
  width: 36,
  height: 36,
  p: 0.5,
  borderRadius: `${radii.control}px`,
  color: 'text.secondary',
  // 36 px is the visual size; the hit area stays a 44 px touch target.
  '&::after': {
    content: '""',
    position: 'absolute',
    inset: -4,
  },
  '&:hover': {
    color: 'text.primary',
    backgroundColor: 'action.hover',
  },
  '&.Mui-disabled': { color: 'text.disabled' },
} as const

function CopyAction() {
  const copied = useAuiState((state) => state.message.isCopied)

  return (
    <Tooltip title={copied ? 'Copied' : 'Copy message'} placement="bottom">
      <ActionBarPrimitive.Copy
        copiedDuration={durations.copied}
        aria-label="Copy message"
        render={<IconButton sx={actionButton} />}
      >
        {copied ? <CheckRounded fontSize="small" /> : <ContentCopyRounded fontSize="small" />}
      </ActionBarPrimitive.Copy>
    </Tooltip>
  )
}

function EditAction() {
  return (
    <Tooltip title="Edit message" placement="bottom">
      <ActionBarPrimitive.Edit
        aria-label="Edit message"
        render={<IconButton sx={actionButton} />}
      >
        <EditOutlined fontSize="small" />
      </ActionBarPrimitive.Edit>
    </Tooltip>
  )
}

function RegenerateAction() {
  return (
    <Tooltip title="Regenerate reply" placement="bottom">
      <ActionBarPrimitive.Reload
        aria-label="Regenerate reply"
        onClick={() => requestChatRegeneration()}
        render={<IconButton sx={actionButton} />}
      >
        <RefreshRounded fontSize="small" />
      </ActionBarPrimitive.Reload>
    </Tooltip>
  )
}

/** Metadata written by the model adapter or the thread loader. */
function readFeedback(custom: unknown): ChatMessageFeedback {
  if (typeof custom !== 'object' || custom === null) return {}
  const value = custom as Record<string, unknown>

  return {
    ...(typeof value.messageId === 'string'
      ? { messageId: value.messageId }
      : {}),
    ...(value.rating === 1 || value.rating === -1
      ? { rating: value.rating }
      : {}),
    ...(typeof value.reported === 'boolean'
      ? { reported: value.reported }
      : {}),
  }
}

const reportReasonLabels: Record<ChatReportReason, string> = {
  incorrect: 'Incorrect or misleading',
  harmful: 'Harmful or unsafe',
  outdated: 'Out of date',
  other: 'Something else',
}

function ReportDialog({
  messageId,
  open,
  onClose,
  onReported,
}: {
  messageId: string
  open: boolean
  onClose: () => void
  onReported: () => void
}) {
  const [reason, setReason] = useState<ChatReportReason>('incorrect')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    if (submitting) return
    onClose()
  }

  const submit = async () => {
    setSubmitting(true)
    setError(null)
    try {
      await reportChatMessage(messageId, reason, comment)
      setComment('')
      onReported()
      onClose()
    } catch {
      setError('The report could not be saved. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      aria-labelledby="report-reply-title"
      fullWidth
      maxWidth="xs"
    >
      <DialogHeader id="report-reply-title" title="Report this reply" onClose={close} closeDisabled={submitting} />
      <DialogContent>
        <FormControl sx={{ mt: 1 }}>
          <FormLabel id="report-reason-label">What is wrong with it?</FormLabel>
          <RadioGroup
            aria-labelledby="report-reason-label"
            value={reason}
            onChange={(event) =>
              setReason(event.target.value as ChatReportReason)
            }
          >
            {chatReportReasons.map((value) => (
              <FormControlLabel
                key={value}
                value={value}
                control={<Radio size="small" />}
                label={reportReasonLabels[value]}
              />
            ))}
          </RadioGroup>
        </FormControl>
        <TextField
          label="Details (optional)"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          multiline
          minRows={3}
          fullWidth
          margin="normal"
          slotProps={{ htmlInput: { maxLength: 2000 } }}
          error={error !== null}
          helperText={error ?? ' '}
        />
      </DialogContent>
      <DialogFooter>
        <Button onClick={close} disabled={submitting}>
          Cancel
        </Button>
        <Button onClick={submit} variant="contained" disabled={submitting}>
          Send report
        </Button>
      </DialogFooter>
    </Dialog>
  )
}

/**
 * Thumbs up/down and report controls for a saved reply. They stay hidden when
 * the reply has no stored id: a cancelled run has nothing to attach to.
 */
function FeedbackActions() {
  const feedback = readFeedback(
    useAuiState((state) => state.message.metadata?.custom),
  )
  const [rating, setRating] = useState<ChatMessageRating>(
    feedback.rating ?? 0,
  )
  const [reported, setReported] = useState(Boolean(feedback.reported))
  const [notice, setNotice] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const messageId = feedback.messageId
  if (!messageId) return null

  const vote = (next: 1 | -1) => {
    const previous = rating
    const value: ChatMessageRating = rating === next ? 0 : next
    setRating(value)
    void rateChatMessage(messageId, value).catch(() => {
      setRating(previous)
      setNotice('Your rating could not be saved.')
    })
  }

  return (
    <>
      <Tooltip
        title={rating === 1 ? 'Remove helpful vote' : 'Mark reply as helpful'}
        placement="bottom"
      >
        <IconButton
          aria-label="Mark reply as helpful"
          aria-pressed={rating === 1}
          onClick={() => vote(1)}
          sx={{
            ...actionButton,
            ...(rating === 1 ? { color: 'primary.main' } : {}),
          }}
        >
          {rating === 1 ? (
            <ThumbUpRounded fontSize="small" />
          ) : (
            <ThumbUpOutlined fontSize="small" />
          )}
        </IconButton>
      </Tooltip>
      <Tooltip
        title={rating === -1 ? 'Remove negative vote' : 'Mark reply as unhelpful'}
        placement="bottom"
      >
        <IconButton
          aria-label="Mark reply as unhelpful"
          aria-pressed={rating === -1}
          onClick={() => vote(-1)}
          sx={{
            ...actionButton,
            ...(rating === -1 ? { color: 'error.main' } : {}),
          }}
        >
          {rating === -1 ? (
            <ThumbDownRounded fontSize="small" />
          ) : (
            <ThumbDownOutlined fontSize="small" />
          )}
        </IconButton>
      </Tooltip>
      <Tooltip
        title={reported ? 'Report sent' : 'Report reply'}
        placement="bottom"
      >
        <IconButton
          aria-label="Report reply"
          onClick={() => setDialogOpen(true)}
          sx={{
            ...actionButton,
            ...(reported ? { color: 'primary.main' } : {}),
          }}
        >
          {reported ? (
            <FlagRounded fontSize="small" />
          ) : (
            <FlagOutlined fontSize="small" />
          )}
        </IconButton>
      </Tooltip>
      <ReportDialog
        messageId={messageId}
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onReported={() => {
          setReported(true)
          setNotice('Report saved. Thanks for the feedback.')
        }}
      />
      {createPortal(
        <Snackbar
          open={notice !== null}
          autoHideDuration={durations.notice}
          onClose={() => setNotice(null)}
          message={notice}
        />,
        document.body,
      )}
    </>
  )
}

function BranchControls() {
  const theme = useTheme()
  const hasBranches = useAuiState((state) => state.message.branchCount > 1)
  if (!hasBranches) return null

  return (
    <BranchPickerPrimitive.Root
      hideWhenSingleBranch
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: `${radii.subtle}px`,
        paddingInline: 4,
      }}
    >
      <Tooltip title="Previous version" placement="bottom">
        <BranchPickerPrimitive.Previous
          aria-label="Previous version"
          render={<IconButton sx={actionButton} />}
        >
          <ChevronLeftRounded fontSize="small" />
        </BranchPickerPrimitive.Previous>
      </Tooltip>
      <Typography
        variant="caption"
        component="span"
        sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}
      >
        <BranchPickerPrimitive.Number /> / <BranchPickerPrimitive.Count />
      </Typography>
      <Tooltip title="Next version" placement="bottom">
        <BranchPickerPrimitive.Next
          aria-label="Next version"
          render={<IconButton sx={actionButton} />}
        >
          <ChevronRightRounded fontSize="small" />
        </BranchPickerPrimitive.Next>
      </Tooltip>
    </BranchPickerPrimitive.Root>
  )
}

/**
 * Action row under a bubble. The negative inline margin cancels the icon
 * button's own padding, so the first icon sits flush with the bubble edge
 * instead of floating a few pixels away from it.
 */
function ActionsRow({
  edge,
  children,
}: {
  edge: 'start' | 'end'
  children: ReactNode
}) {
  return (
    <Stack
      className="mira-message-actions"
      direction="row"
      // 36 px buttons with 8 px between them: the 44 px hit areas meet but
      // never overlap, so a tap cannot land on two controls at once.
      spacing={1}
      sx={{
        alignItems: 'center',
        flexWrap: 'wrap',
        // Reserve the row even while it is empty, so the controls appearing
        // after a reply finishes do not push the messages below it down.
        minHeight: 36,
        mt: 0.25,
        // Cancel the first icon's own padding so it sits flush with the bubble
        // edge. Logical sides keep that edge correct when the page mirrors.
        marginInlineStart: edge === 'start' ? '-8px' : 0,
        marginInlineEnd: edge === 'end' ? '-8px' : 0,
        opacity: 0,
        pointerEvents: 'none',
        transition: `opacity ${durations.hover}ms ease`,
        // Touch screens have no hover: keep the actions reachable.
        '@media (hover: none)': { opacity: 1, pointerEvents: 'auto' },
      }}
    >
      {children}
    </Stack>
  )
}

/** Copy and edit controls shown under a user message. */
export function UserMessageActions() {
  return (
    <ActionsRow edge="end">
      <CopyAction />
      <EditAction />
    </ActionsRow>
  )
}

/** Copy and regenerate controls shown under a finished assistant reply. */
export function AssistantMessageActions() {
  const isRunning = useAuiState(
    (state) => state.message.status?.type === 'running',
  )
  // Keep the empty row while the reply streams: replacing it with controls
  // later would change the message height and shift the thread.
  if (isRunning) return <ActionsRow edge="start">{null}</ActionsRow>

  return (
    <ActionsRow edge="start">
      <CopyAction />
      <RegenerateAction />
      <FeedbackActions />
      <BranchControls />
    </ActionsRow>
  )
}
