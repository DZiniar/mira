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

/**
 * The only durations the app uses, in milliseconds. A component picks a role
 * instead of a number, so a hover in the sidebar and a hover on a card feel
 * the same. Roles that are deliberately different say what they are for.
 */
export const durations = {
  /** A press: the shortest motion the eye reads as feedback. */
  press: 120,
  /** Hover, focus and cross-fade between two states. */
  hover: 200,
  /** An element entering the page. */
  enter: 320,
  /** The circular reveal behind a theme change. */
  theme: 520,
  /** A streamed Markdown chunk fading in. */
  stream: 180,
  /** A collapsible region opening or closing. */
  collapse: 280,
  /** A status label breathing while the agent works. */
  statusPulse: 850,
  /** One cycle of the typing dots. */
  typing: 1400,
  /** The sun/moon glyph swap inside the theme toggle. */
  themeGlyph: 480,
  /** A glyph fading out before its replacement arrives. */
  themeFade: 240,
  /** Lead time before the incoming glyph starts. */
  themeLead: 90,
  /** Sun rays settling after a hover. */
  themeRays: 620,
  /** A token total easing towards its next value. */
  counter: 600,
  /** "Copied" acknowledgement before it reverts. */
  copied: 1600,
  /** A short notice, such as a failed copy. */
  notice: 3200,
  /** A notice that needs reading time, such as a saved agent. */
  noticeLong: 4000,
} as const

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
