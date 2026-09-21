import type { ReactNode } from 'react'
import { IconButton, Stack, Tooltip, Typography } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import {
  CheckRounded,
  ChevronLeftRounded,
  ChevronRightRounded,
  ContentCopyRounded,
  EditOutlined,
  RefreshRounded,
} from '@mui/icons-material'
import {
  ActionBarPrimitive,
  BranchPickerPrimitive,
  useAuiState,
} from '@assistant-ui/react'
import { requestChatRegeneration } from '../../lib/chat-model'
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
        copiedDuration={1600}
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
        mt: 0.25,
        // Cancel the first icon's own padding so it sits flush with the bubble
        // edge. Logical sides keep that edge correct when the page mirrors.
        marginInlineStart: edge === 'start' ? '-8px' : 0,
        marginInlineEnd: edge === 'end' ? '-8px' : 0,
        opacity: 0,
        pointerEvents: 'none',
        transition: 'opacity 160ms ease',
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
  if (isRunning) return null

  return (
    <ActionsRow edge="start">
      <CopyAction />
      <RegenerateAction />
      <BranchControls />
    </ActionsRow>
  )
}
