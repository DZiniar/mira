import { Box, Typography } from '@mui/material'
import {
  agentStatusLabels,
  useAgentStatus,
} from '../../lib/chat-status'

/**
 * Live agent status as a dot plus label. Rendered inside the assistant bubble
 * while the run has not produced any text yet, so the user sees what the agent
 * is doing before the first token arrives.
 */
export function AgentStatus() {
  const status = useAgentStatus()
  if (status === 'idle') return null

  const isDone = status === 'completed'

  return (
    <Box
      aria-live="polite"
      sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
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
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {agentStatusLabels[status]}
      </Typography>
    </Box>
  )
}
