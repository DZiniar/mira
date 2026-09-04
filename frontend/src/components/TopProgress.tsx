import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { LinearProgress } from '@mui/material'
import { useLocation } from 'react-router-dom'
import {
  ProgressContext,
  type ProgressContextValue,
} from '../lib/progress-context'

/**
 * Thin indeterminate bar pinned to the top of the viewport. Route changes and
 * async actions call `start()`/`stop()`; concurrent calls are reference-counted.
 */
export function TopProgressProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(0)
  const { pathname } = useLocation()
  const firstRender = useRef(true)

  const start = useCallback(() => setActive((count) => count + 1), [])
  const stop = useCallback(
    () => setActive((count) => Math.max(0, count - 1)),
    [],
  )

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }

    start()
    const timer = window.setTimeout(stop, 450)
    return () => {
      window.clearTimeout(timer)
      stop()
    }
  }, [pathname, start, stop])

  const value: ProgressContextValue = { start, stop }

  return (
    <ProgressContext.Provider value={value}>
      {children}
      <LinearProgress
        aria-label="Loading"
        aria-hidden={active === 0}
        sx={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          zIndex: (theme) => theme.zIndex.modal + 2,
          backgroundColor: 'transparent',
          opacity: active > 0 ? 1 : 0,
          transition: 'opacity 160ms linear',
          pointerEvents: 'none',
          '& .MuiLinearProgress-bar': {
            backgroundColor: 'primary.main',
          },
        }}
      />
    </ProgressContext.Provider>
  )
}
