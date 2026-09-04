import { useSyncExternalStore } from 'react'
import { Box, Typography } from '@mui/material'
import {
  agentStatusLabels,
  getAgentStatus,
  subscribeAgentStatus,
} from '../../lib/chat-status'

function useAgentStatus() {
  return useSyncExternalStore(subscribeAgentStatus, getAgentStatus)
}

/**
 * Live agent status for the conversation header. Idle falls back to the
 * conversation title, mirroring the pre-run state of the chat.
 */
export function AgentStatus() {
  const status = useAgentStatus()
  const isIdle = status === 'idle'
  const isDone = status === 'completed'

  return (
    <Box
      aria-live="polite"
      sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minHeight: 20 }}
    >
      {!isIdle && (
        <Box
          aria-hidden="true"
          sx={{
            width: 6,
            height: 6,
            flexShrink: 0,
            borderRadius: '50%',
            backgroundColor: isDone ? 'primary.main' : 'secondary.main',
            animation: isDone
              ? 'none'
              : 'mira-status-pulse 1.4s ease-in-out infinite',
          }}
        />
      )}
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {isIdle ? 'New conversation' : agentStatusLabels[status]}
      </Typography>
    </Box>
  )
}
