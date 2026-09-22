import { useEffect, useRef } from 'react'
import { Box, Typography } from '@mui/material'
import { animate, eases } from 'animejs'
import {
  agentStatusLabels,
  useAgentStatus,
} from '../../lib/chat-status'
import { prefersReducedMotion } from '../../lib/motion'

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
      <StatusDot pulse={!isDone} done={isDone} />
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {agentStatusLabels[status]}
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

    const animation = animate(element, {
      opacity: [0.3, 1],
      duration: 1000,
      loop: true,
      alternate: true,
      ease: eases.inOutSine,
    })

    return () => {
      animation.revert()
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
