import type { ReactNode } from 'react'
import { IconButton, Stack, Tooltip, Typography } from '@mui/material'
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
  width: 44,
  height: 44,
  color: 'text.secondary',
  '&:hover': {
    color: 'text.primary',
    backgroundColor: 'rgba(29, 26, 21, 0.06)',
  },
  '&.Mui-disabled': { color: 'rgba(29, 26, 21, 0.25)' },
} as const

function CopyAction() {
  const copied = useAuiState((state) => state.message.isCopied)

  return (
    <Tooltip title={copied ? 'Copied' : 'Copy message'}>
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
    <Tooltip title="Edit message">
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
    <Tooltip title="Regenerate reply">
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
  const hasBranches = useAuiState((state) => state.message.branchCount > 1)
  if (!hasBranches) return null

  return (
    <BranchPickerPrimitive.Root
      hideWhenSingleBranch
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        border: '1px solid rgba(29, 26, 21, 0.12)',
        borderRadius: `${radii.subtle}px`,
        paddingInline: 4,
      }}
    >
      <Tooltip title="Previous version">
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
      <Tooltip title="Next version">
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

function ActionsRow({ children }: { children: ReactNode }) {
  return (
    <Stack
      className="mira-message-actions"
      direction="row"
      spacing={0.5}
      sx={{
        alignItems: 'center',
        flexWrap: 'wrap',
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
    <ActionsRow>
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
    <ActionsRow>
      <CopyAction />
      <RegenerateAction />
      <BranchControls />
    </ActionsRow>
  )
}
