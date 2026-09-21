import { flushSync } from 'react-dom'
import { animate, cubicBezier, type JSAnimation } from 'animejs'
import { prefersReducedMotion } from './motion'

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => {
    ready: Promise<void>
    finished: Promise<void>
  }
}

/** Matches the curve the theme switch has always used. */
const REVEAL_EASE = cubicBezier(0.32, 0.72, 0.18, 1)
const REVEAL_DURATION = 720

let runningReveal: JSAnimation | null = null
let revealGeneration = 0

/**
 * Swaps the theme behind a circular reveal that grows from the control the
 * user pressed. The browser snapshots the page before and after the swap, and
 * the new snapshot is clipped open over the old one, so the whole UI changes
 * with one motion instead of a hard flip.
 *
 * The clip is a plain `clip-path` on the snapshot (`index.css`) that reads the
 * `--mira-vt-radius` custom property. anime.js animates that property after
 * `ready`, so the circle is driven by the same engine as every other animation
 * here. The snapshot starts clipped shut, which means there is no flash of the
 * finished page before the first frame.
 *
 * Falls back to an instant swap where the View Transitions API is missing and
 * whenever the user asked for reduced motion.
 */
export function runThemeTransition(
  update: () => void,
  origin?: { x: number; y: number },
) {
  const doc = document as ViewTransitionDocument

  if (!doc.startViewTransition || prefersReducedMotion()) {
    stopRunningReveal()
    update()
    return
  }

  const x = origin?.x ?? window.innerWidth / 2
  const y = origin?.y ?? window.innerHeight / 2
  const root = document.documentElement
  root.style.setProperty('--mira-vt-x', `${x}px`)
  root.style.setProperty('--mira-vt-y', `${y}px`)
  root.style.setProperty('--mira-vt-radius', '0px')
  stopRunningReveal()

  // Radius that still covers the farthest viewport corner from the button.
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  )
  const circle = { radius: 0 }
  const generation = ++revealGeneration

  const transition = doc.startViewTransition(() => {
    flushSync(update)
  })

  transition.ready
    .then(() => {
      if (generation !== revealGeneration) return
      runningReveal = animate(circle, {
        radius,
        duration: REVEAL_DURATION,
        ease: REVEAL_EASE,
        onUpdate: () => {
          root.style.setProperty('--mira-vt-radius', `${circle.radius}px`)
        },
      })
    })
    .catch(() => undefined)

  transition.finished
    .then(() => {
      if (generation !== revealGeneration) return
      stopRunningReveal()
      root.style.removeProperty('--mira-vt-radius')
    })
    .catch(() => undefined)
}

function stopRunningReveal() {
  revealGeneration += 1
  runningReveal?.pause()
  runningReveal = null
}
