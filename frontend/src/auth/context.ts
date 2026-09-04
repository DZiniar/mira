import { createContext } from 'react'
import type { AuthSession } from '../lib/auth-client'

export type AuthContextValue = {
  session: AuthSession | null
  isPending: boolean
  isDemo: boolean
  refetch: () => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
