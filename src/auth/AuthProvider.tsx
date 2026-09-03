import { useCallback, useMemo, type ReactNode } from 'react'
import { authClient } from '../lib/auth-client'
import { AuthContext, type AuthContextValue } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data, isPending, refetch } = authClient.useSession()

  const session = data ?? null
  const isDemo = Boolean(
    (session?.user as { isAnonymous?: boolean } | undefined)?.isAnonymous,
  )

  const signOut = useCallback(async () => {
    await authClient.signOut()
    await refetch()
  }, [refetch])

  const refresh = useCallback(async () => {
    await refetch()
  }, [refetch])

  const value = useMemo<AuthContextValue>(
    () => ({ session, isPending, isDemo, refetch: refresh, signOut }),
    [session, isPending, isDemo, refresh, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
