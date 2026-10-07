import { useLayoutEffect, useRef } from 'react'

/**
 * Shared curves for the app's motion. They mirror the Material easings used
 * elsewhere, so the Web Animations API lands on the same feel as the MUI
 * transitions that only change colour. The curves start and end gently on
 * purpose: a fast-out ease reads as a snap rather than a movement.
 */
export const ENTER_EASE = 'cubic-bezier(0.33, 0, 0.2, 1)'
export const SETTLE_EASE = 'cubic-bezier(0.4, 0, 0.2, 1)'
export const EXIT_EASE = 'cubic-bezier(0.45, 0, 0.55, 1)'

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * Ends an animation without leaving it in effect: the final frame is written
 * as inline styles, then the effect is cancelled. Cancelling alone would drop
 * the element back to its pre-animation state, and keeping `fill: 'forwards'`
 * leaves an effect that later writes have to fight.
 */
export function settleAnimation(animation: Animation) {
  animation.finished
    .then(() => {
      animation.commitStyles()
      animation.cancel()
    })
    .catch(() => undefined)
}

type EnterMotionOptions = {
  /** Milliseconds to wait before the element starts moving. */
  delay?: number
  /** Horizontal offset the element travels from, in pixels. */
  x?: number
  /** Vertical offset the element travels from, in pixels. */
  y?: number
  duration?: number
  /** Set to false for content that was not just added to the page. */
  enabled?: boolean
}

/**
 * Slides an element in from a small offset while it fades up. Runs in a layout
 * effect, so the first frame is hidden before paint. Callers that animate only
 * freshly streamed content pass `enabled: false` for saved content.
 */
export function useEnterMotion<T extends HTMLElement>({
  delay = 0,
  x = -3,
  y = 0,
  duration = 320,
  enabled = true,
}: EnterMotionOptions = {}) {
  const ref = useRef<T>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element || !enabled) return

    if (prefersReducedMotion()) {
      element.style.removeProperty('opacity')
      element.style.removeProperty('transform')
      return
    }

    // `backwards` hides the element during the delay without an inline
    // `opacity: 0`, and `settleAnimation` writes the final frame on finish.
    const animation = element.animate(
      [
        { opacity: 0, transform: `translate(${x}px, ${y}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration, delay, easing: ENTER_EASE, fill: 'backwards' },
    )
    settleAnimation(animation)

    return () => {
      animation.cancel()
    }
  }, [delay, duration, enabled, x, y])

  return ref
}
