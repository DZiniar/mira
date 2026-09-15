import { createContext } from 'react'
import type { AuthSession } from '../lib/auth-client'

export type AuthContextValue = {
  session: AuthSession | null
  isPending: boolean
  isDemo: boolean
  /** Workspace-wide access flag resolved by the server, not the client. */
  isAdmin: boolean
  isAdminPending: boolean
  refetch: () => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
