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
 * Turns a CSS cubic-bezier curve into a function, so JS-driven tweens such as
 * the theme reveal can follow the same easing as the declarative animations.
 */
export function cubicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by

  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx

  const solveX = (x: number) => {
    let t = x
    for (let i = 0; i < 8; i += 1) {
      const dx = sampleX(t) - x
      if (Math.abs(dx) < 1e-5) return t
      const derivative = sampleDX(t)
      if (Math.abs(derivative) < 1e-6) break
      t -= dx / derivative
    }

    let low = 0
    let high = 1
    t = x
    for (let i = 0; i < 20; i += 1) {
      const dx = sampleX(t) - x
      if (Math.abs(dx) < 1e-5) return t
      if (dx > 0) high = t
      else low = t
      t = (low + high) / 2
    }
    return t
  }

  return (x: number) => sampleY(solveX(x))
}

type TweenOptions = {
  duration: number
  /** Milliseconds to wait before the first frame. */
  delay?: number
  /** Maps linear progress (0–1) to eased progress. */
  ease?: (progress: number) => number
  onUpdate: (progress: number) => void
  onComplete?: () => void
}

export type Tween = {
  pause: () => void
}

/**
 * Small requestAnimationFrame tween for values the Web Animations API cannot
 * reach, such as the CSS custom property that grows the theme reveal circle.
 */
export function tween({
  duration,
  delay = 0,
  ease = (progress) => progress,
  onUpdate,
  onComplete,
}: TweenOptions): Tween {
  let frame: number | undefined
  let timer: number | undefined
  let startedAt: number | undefined
  let stopped = false

  const step = (now: number) => {
    if (stopped) return
    if (startedAt === undefined) startedAt = now

    const elapsed = now - startedAt
    const progress = duration <= 0 ? 1 : Math.min(elapsed / duration, 1)
    onUpdate(ease(progress))

    if (progress < 1) {
      frame = requestAnimationFrame(step)
    } else {
      onComplete?.()
    }
  }

  timer = window.setTimeout(() => {
    timer = undefined
    frame = requestAnimationFrame(step)
  }, delay)

  return {
    pause() {
      stopped = true
      if (timer !== undefined) window.clearTimeout(timer)
      if (frame !== undefined) cancelAnimationFrame(frame)
    },
  }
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
    const animation = element.animate(
      [
        { opacity: 0, transform: `translateX(${x}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration, delay, easing: ENTER_EASE, fill: 'forwards' },
    )

    return () => {
      animation.cancel()
    }
  }, [delay, duration, x])

  return ref
}

/**
 * Charts get a slower, vertical entrance than the interface around them: they
 * carry the most information on the page, and the drawn series need a beat to
 * be read. The MUI chart animations are switched off (`skipAnimation`) so this
 * is the only motion they run, and it stays on the same approach as the rest.
 */
export function useChartReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element || prefersReducedMotion()) return

    element.style.opacity = '0'
    const animation = element.animate(
      [
        { opacity: 0, transform: 'translateY(12px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 950, easing: SETTLE_EASE, fill: 'forwards' },
    )

    return () => {
      animation.cancel()
    }
  }, [])

  return ref
}
