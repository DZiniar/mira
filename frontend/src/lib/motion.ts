import { useLayoutEffect, useRef } from 'react'
import { animate, cubicBezier } from 'animejs'

/**
 * Shared curves for the app's motion. They mirror the Material easings used
 * elsewhere, so anime.js easings land on the same feel as the MUI transitions
 * that only change colour. The curves start and end gently on purpose: a
 * fast-out ease reads as a snap rather than a movement.
 */
export const ENTER_EASE = cubicBezier(0.33, 0, 0.2, 1)
export const SETTLE_EASE = cubicBezier(0.4, 0, 0.2, 1)
export const EXIT_EASE = cubicBezier(0.45, 0, 0.55, 1)

/** Anime.js does not read the media query itself, so every caller checks it. */
export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

type EnterMotionOptions = {
  /** Milliseconds to wait before the element starts moving. */
  delay?: number
  /** Horizontal offset the element travels from, in pixels. */
  x?: number
  duration?: number
}

/**
 * Slides an element in from a small offset while it fades up. Runs in a layout
 * effect and hides the element on the very first frame, so there is no flash of
 * the finished content before the animation starts.
 */
export function useEnterMotion<T extends HTMLElement>({
  delay = 0,
  x = -3,
  duration = 420,
}: EnterMotionOptions = {}) {
  const ref = useRef<T>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return

    if (prefersReducedMotion()) {
      element.style.removeProperty('opacity')
      element.style.removeProperty('transform')
      return
    }

    element.style.opacity = '0'
    const animation = animate(element, {
      opacity: [0, 1],
      translateX: [x, 0],
      duration,
      delay,
      ease: ENTER_EASE,
    })

    return () => {
      animation.pause()
    }
  }, [delay, duration, x])

  return ref
}

/**
 * Charts get a slower, vertical entrance than the interface around them: they
 * carry the most information on the page, and the drawn series need a beat to
 * be read. The MUI chart animations are switched off (`skipAnimation`) so this
 * is the only motion they run, and it stays on the same engine as the rest.
 */
export function useChartReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element || prefersReducedMotion()) return

    element.style.opacity = '0'
    const animation = animate(element, {
      opacity: [0, 1],
      translateY: [12, 0],
      duration: 950,
      ease: SETTLE_EASE,
    })

    return () => {
      animation.pause()
    }
  }, [])

  return ref
}
