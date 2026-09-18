import { flushSync } from 'react-dom'

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => {
    ready: Promise<void>
    finished: Promise<void>
  }
}

/**
 * Swaps the theme behind a circular reveal that grows from the control the
 * user pressed. The browser snapshots the page before and after the swap, and
 * the new snapshot is clipped open over the old one, so the whole UI changes
 * with one motion instead of a hard flip.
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
    update()
    return
  }

  const x = origin?.x ?? window.innerWidth / 2
  const y = origin?.y ?? window.innerHeight / 2
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  )

  const transition = doc.startViewTransition(() => {
    flushSync(update)
  })

  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${radius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 420,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      )
    })
    .catch(() => undefined)

  transition.finished.catch(() => undefined)
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
