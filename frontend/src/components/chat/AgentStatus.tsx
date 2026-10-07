import { useEffect, useRef } from 'react'
import { Box, Typography } from '@mui/material'
import {
  agentStatusLabels,
  useAgentStatus,
  useAgentStatusDetail,
} from '../../lib/chat-status'
import { durations, prefersReducedMotion } from '../../lib/motion'

/**
 * Live agent status as a dot plus label. Rendered inside the assistant bubble
 * while the run has not produced any text yet, so the user sees what the agent
 * is doing before the first token arrives.
 */
export function AgentStatus() {
  const status = useAgentStatus()
  const detail = useAgentStatusDetail()
  if (status === 'idle') return null

  const isDone = status === 'completed'
  const label =
    status === 'fetching' && detail
      ? `Fetching ${detail}`
      : status === 'searching' && detail
        ? `Searching the web · ${detail}`
        : status === 'searching_documents' && detail
          ? `Searching project documents · ${detail}`
          : status === 'reading' && detail
            ? `Reading ${detail}`
            : status === 'querying' && detail
              ? `Querying database · ${detail}`
              : agentStatusLabels[status]

  return (
    <Box
      aria-live="polite"
      sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
    >
      <StatusDot pulse={!isDone} done={isDone} />
      <Typography
        variant="caption"
        noWrap
        title={label}
        sx={{ color: 'text.secondary', minWidth: 0 }}
      >
        {label}
      </Typography>
    </Box>
  )
}

/**
 * The dot breathes while the agent works and stays solid once the run ends.
 * A separate component keeps the animation hooks below the early return.
 */
function StatusDot({ pulse, done }: { pulse: boolean; done: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    if (!pulse || prefersReducedMotion()) {
      element.style.opacity = '1'
      return
    }

    const animation = element.animate([{ opacity: 0.3 }, { opacity: 1 }], {
      duration: durations.statusPulse,
      iterations: Infinity,
      direction: 'alternate',
      easing: 'ease-in-out',
    })

    return () => {
      animation.cancel()
    }
  }, [pulse])

  return (
    <Box
      ref={ref}
      aria-hidden="true"
      sx={{
        width: 6,
        height: 6,
        flexShrink: 0,
        borderRadius: '50%',
        backgroundColor: done ? 'primary.main' : 'secondary.main',
      }}
    />
  )
}
