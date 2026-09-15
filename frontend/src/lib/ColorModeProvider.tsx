import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useMediaQuery } from '@mui/material'
import type { ColorMode } from '../theme'
import {
  ColorModeContext,
  type ColorModePreference,
} from './color-mode-context'

const STORAGE_KEY = 'mira.color-mode'

function readStoredPreference(): ColorModePreference {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored
    }
  } catch {
    // Storage can be unavailable (private mode, disabled cookies).
  }
  return 'system'
}

/**
 * Owns the light/dark choice. "System" follows `prefers-color-scheme` live;
 * picking a mode stores it locally and overrides the system setting.
 */
export function ColorModeProvider({ children }: { children: ReactNode }) {
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)', {
    noSsr: true,
  })
  const [preference, setPreferenceState] =
    useState<ColorModePreference>(readStoredPreference)

  const mode: ColorMode =
    preference === 'system' ? (systemDark ? 'dark' : 'light') : preference

  const setPreference = useCallback((next: ColorModePreference) => {
    setPreferenceState(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // The choice still applies for this tab.
    }
  }, [])

  const toggle = useCallback(() => {
    setPreference(mode === 'dark' ? 'light' : 'dark')
  }, [mode, setPreference])

  const value = useMemo(
    () => ({ mode, preference, setPreference, toggle }),
    [mode, preference, setPreference, toggle],
  )

  return (
    <ColorModeContext.Provider value={value}>
      {children}
    </ColorModeContext.Provider>
  )
}
