import { createContext } from 'react'

export type ProgressContextValue = {
  start: () => void
  stop: () => void
}

export const ProgressContext = createContext<ProgressContextValue | null>(null)
