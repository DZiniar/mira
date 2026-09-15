import { createContext, useContext } from 'react'
import type { ColorMode } from '../theme'

export type ColorModePreference = 'system' | ColorMode

export type ColorModeContextValue = {
  /** Resolved mode handed to the MUI theme. */
  mode: ColorMode
  /** What the user picked: system, light or dark. */
  preference: ColorModePreference
  setPreference: (next: ColorModePreference) => void
  /** Flips between light and dark, leaving "system" behind. */
  toggle: () => void
}

export const ColorModeContext = createContext<ColorModeContextValue | null>(
  null,
)

export function useColorMode() {
  const context = useContext(ColorModeContext)
  if (!context) {
    throw new Error('useColorMode must be used inside ColorModeProvider')
  }
  return context
}
