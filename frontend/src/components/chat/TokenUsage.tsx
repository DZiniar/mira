import { useEffect, useRef, useState } from 'react'
import { Stack, Typography } from '@mui/material'
import { formatNumber } from '../../lib/format'
import { durations } from '../../lib/motion'
import { useTokenUsage } from '../../lib/token-usage'

/** Count-up duration: long enough to notice, short enough to not lag behind. */
const countDuration = durations.counter

/**
 * Eases the displayed total towards the stored one. Users with reduced motion
 * get the final number on the next frame. Starts at the current total on mount,
 * so a page load does not replay the whole history.
 */
function useAnimatedTokens(target: number): number {
  const [display, setDisplay] = useState(target)
  const shown = useRef(target)

  useEffect(() => {
    const from = shown.current
    if (from === target) return

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const duration = reducedMotion ? 0 : countDuration

    let frame = 0
    const startedAt = performance.now()

    const tick = (now: number) => {
      const progress =
        duration === 0 ? 1 : Math.min(1, (now - startedAt) / duration)
      const eased = 1 - (1 - progress) ** 3
      const next = Math.round(from + (target - from) * eased)

      shown.current = next
      setDisplay(next)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target])

  return display
}

/**
 * Token spend of the finished replies, read from the localStorage-backed
 * counter. Sits in the chat header so the cost stays visible while chatting.
 */
export function TokenUsage() {
  const usage = useTokenUsage()
  const total = usage.inputTokens + usage.outputTokens
  const animatedTotal = useAnimatedTokens(total)
  const replyWord = usage.replies === 1 ? 'reply' : 'replies'
  const models = Object.entries(usage.models).sort(
    ([, a], [, b]) =>
      b.inputTokens + b.outputTokens - (a.inputTokens + a.outputTokens),
  )
  const details = [
    `${formatNumber(usage.inputTokens)} sent, ${formatNumber(
      usage.outputTokens,
    )} received in ${usage.replies} ${replyWord}.`,
    ...models.map(
      ([model, spend]) =>
        `${model}: ${formatNumber(spend.inputTokens + spend.outputTokens)} tokens in ${spend.replies} ${
          spend.replies === 1 ? 'reply' : 'replies'
        }`,
    ),
  ].join('\n')

  return (
    <Stack
      direction="row"
      spacing={1}
      title={details}
      sx={{ marginInlineStart: 'auto', flexShrink: 0, alignItems: 'baseline' }}
    >
      <Typography
        variant="caption"
        sx={{ display: { xs: 'none', sm: 'block' }, color: 'text.secondary' }}
      >
        Tokens used
      </Typography>
      <Typography
        variant="body2"
        sx={{
          fontWeight: 600,
          lineHeight: 1.2,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {formatNumber(animatedTotal)}
      </Typography>
    </Stack>
  )
}
