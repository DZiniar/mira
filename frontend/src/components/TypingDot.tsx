import { useEffect, useRef } from 'react'
import { Box, type SxProps, type Theme } from '@mui/material'
import { durations, prefersReducedMotion } from '../lib/motion'

type TypingDotProps = {
  /** Milliseconds of phase offset, so a row of dots ripples. */
  delay?: number
  sx?: SxProps<Theme>
}

/**
 * One "still typing" dot. The loop walks opacity 0.25 → 1 → 0.25 while the dot
 * lifts by two pixels, matching the old CSS keyframes frame for frame, but
 * driven by the Web Animations API so the timing lives in one place with the
 * other motion.
 */
export function TypingDot({ delay = 0, sx }: TypingDotProps) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    if (prefersReducedMotion()) {
      element.style.opacity = '0.25'
      return
    }

    const animation = element.animate(
      [
        { opacity: 0.25, transform: 'translateY(0)' },
        { opacity: 1, transform: 'translateY(-1.5px)', offset: 0.3 },
        { opacity: 0.25, transform: 'translateY(0)', offset: 0.6 },
        { opacity: 0.25, transform: 'translateY(0)' },
      ],
      {
        duration: durations.typing,
        // A negative delay starts the loop partway through its first cycle,
        // so the phase offset survives every iteration. A positive delay is
        // applied once and the dots would then pulse together.
        delay: -delay,
        iterations: Infinity,
        easing: 'ease-in-out',
      },
    )

    return () => {
      animation.cancel()
    }
  }, [delay])

  return (
    <Box
      ref={ref}
      component="span"
      aria-hidden="true"
      sx={[
        {
          display: 'inline-block',
          width: 6,
          height: 6,
          borderRadius: '50%',
          backgroundColor: 'currentColor',
          verticalAlign: 'middle',
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  )
}
