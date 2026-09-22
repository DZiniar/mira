import { useEffect, useRef } from 'react'
import { Box, type SxProps, type Theme } from '@mui/material'
import { animate, eases } from 'animejs'
import { prefersReducedMotion } from '../lib/motion'

type TypingDotProps = {
  /** Milliseconds of phase offset, so a row of dots ripples. */
  delay?: number
  sx?: SxProps<Theme>
}

/**
 * One "still typing" dot. The loop walks opacity 0.25 → 1 → 0.25 while the dot
 * lifts by two pixels, matching the old CSS keyframes frame for frame, but
 * driven by anime.js so the timing lives in one place with the other motion.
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

    const animation = animate(element, {
      keyframes: {
        0: { opacity: 0.25, translateY: 0 },
        30: { opacity: 1, translateY: -1.5 },
        60: { opacity: 0.25, translateY: 0 },
        100: { opacity: 0.25, translateY: 0 },
      },
      duration: 1700,
      delay,
      loop: true,
      ease: eases.inOutSine,
    })

    return () => {
      animation.pause()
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
