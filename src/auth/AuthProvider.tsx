import { useCallback, useEffect, useMemo, type ReactNode } from 'react'
import { authClient } from '../lib/auth-client'
import { useTopProgress } from '../lib/useTopProgress'
import { AuthContext, type AuthContextValue } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data, isPending, refetch } = authClient.useSession()
  const { start, stop } = useTopProgress()

  const session = data ?? null
  const isDemo = Boolean(
    (session?.user as { isAnonymous?: boolean } | undefined)?.isAnonymous,
  )

  useEffect(() => {
    if (!isPending) return
    start()
    return () => stop()
  }, [isPending, start, stop])

  const signOut = useCallback(async () => {
    start()
    try {
      await authClient.signOut()
      await refetch()
    } finally {
      stop()
    }
  }, [refetch, start, stop])

  const refresh = useCallback(async () => {
    await refetch()
  }, [refetch])

  const value = useMemo<AuthContextValue>(
    () => ({ session, isPending, isDemo, refetch: refresh, signOut }),
    [session, isPending, isDemo, refresh, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
