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
 * Live agent status, rendered inside the thread while a run is in flight and
 * after it completes. Idle renders nothing: the panel header already says the
 * conversation is new.
 */
export function AgentStatus() {
  const status = useAgentStatus()
  if (status === 'idle') return null

  const isDone = status === 'completed'

  return (
    <Box
      aria-live="polite"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        mt: 2,
        color: 'text.secondary',
      }}
    >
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
      <Typography variant="caption">{agentStatusLabels[status]}</Typography>
    </Box>
  )
}
