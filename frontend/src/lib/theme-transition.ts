import { flushSync } from 'react-dom'
import {
  cubicBezier,
  prefersReducedMotion,
  tween,
  type Tween,
} from './motion'

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => {
    ready: Promise<void>
    finished: Promise<void>
  }
}

/**
 * Starts and lands gently. The old shared curve accelerated hard on the first
 * frame, which read as a snap rather than a sweep.
 */
const REVEAL_EASE = cubicBezier(0.65, 0, 0.35, 1)
const REVEAL_DURATION = 760

/** Soft band at the edge of the circle, matched by `--mira-vt-feather`. */
const REVEAL_FEATHER = 96

let runningReveal: Tween | null = null
let revealGeneration = 0

/**
 * Swaps the theme behind a circular reveal that grows from the control the
 * user pressed. The browser snapshots the page before and after the swap, and
 * the new snapshot is revealed over the old one, so the whole UI changes
 * with one motion instead of a hard flip.
 *
 * The reveal is a plain `mask-image` on the snapshot (`index.css`) that reads
 * the `--mira-vt-radius` custom property. The tween below animates that
 * property after `ready`, so the circle follows the same curves as every other
 * animation here. The snapshot starts fully masked out, which means there is no
 * flash of the finished page before the first frame.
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
  root.style.setProperty('--mira-vt-feather', `${REVEAL_FEATHER}px`)
  root.style.setProperty('--mira-vt-radius', '0px')
  stopRunningReveal()

  // Radius that still covers the farthest viewport corner from the button,
  // plus the feathered edge so the circle is fully opaque when it stops.
  const radius =
    Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    ) + REVEAL_FEATHER
  const generation = ++revealGeneration

  const transition = doc.startViewTransition(() => {
    flushSync(update)
  })

  transition.ready
    .then(() => {
      if (generation !== revealGeneration) return
      runningReveal = tween({
        duration: REVEAL_DURATION,
        ease: REVEAL_EASE,
        onUpdate: (progress) => {
          root.style.setProperty('--mira-vt-radius', `${progress * radius}px`)
        },
      })
    })
    .catch(() => undefined)

  transition.finished
    .then(() => {
      if (generation !== revealGeneration) return
      stopRunningReveal()
      root.style.removeProperty('--mira-vt-radius')
      root.style.removeProperty('--mira-vt-feather')
    })
    .catch(() => undefined)
}

function stopRunningReveal() {
  revealGeneration += 1
  runningReveal?.pause()
  runningReveal = null
}
