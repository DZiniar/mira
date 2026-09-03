import { useContext } from 'react'
import { ProgressContext } from './progress-context'

export function useTopProgress() {
  const context = useContext(ProgressContext)
  if (!context) {
    throw new Error('useTopProgress must be used inside TopProgressProvider')
  }
  return context
}
