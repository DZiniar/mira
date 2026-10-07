import { useCallback, useState, type ReactNode } from 'react'
import { LinearProgress } from '@mui/material'
import {
  ProgressContext,
  type ProgressContextValue,
} from '../lib/progress-context'

/**
 * Thin indeterminate bar pinned to the top of the viewport. Async actions call
 * `start()`/`stop()`; concurrent calls are reference-counted. The bar is only
 * mounted while a real request is active — route changes alone do not show it.
 */
export function TopProgressProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(0)

  const start = useCallback(() => setActive((count) => count + 1), [])
  const stop = useCallback(
    () => setActive((count) => Math.max(0, count - 1)),
    [],
  )

  const value: ProgressContextValue = { start, stop }

  return (
    <ProgressContext.Provider value={value}>
      {children}
      {active > 0 && (
        <LinearProgress
          aria-label="Loading"
          sx={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            height: 3,
            zIndex: (theme) => theme.zIndex.modal + 2,
            backgroundColor: 'transparent',
            pointerEvents: 'none',
            '& .MuiLinearProgress-bar': {
              backgroundColor: 'primary.main',
            },
          }}
        />
      )}
    </ProgressContext.Provider>
  )
}
