import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { getMe } from '../lib/api'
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
  const userId = session?.user.id ?? null
  // Admin access is resolved per user, and the pair is stored together so a
  // previous account's flag never leaks into the next session.
  const [admin, setAdmin] = useState<{
    userId: string
    isAdmin: boolean
  } | null>(null)
  const isAdmin = Boolean(userId) && admin?.userId === userId && admin.isAdmin
  const isAdminPending =
    isPending || (Boolean(userId) && admin?.userId !== userId)

  useEffect(() => {
    if (isPending || !userId) return

    let cancelled = false
    getMe().then(
      (me) => {
        if (!cancelled) setAdmin({ userId, isAdmin: me.isAdmin })
      },
      () => {
        if (!cancelled) setAdmin({ userId, isAdmin: false })
      },
    )

    return () => {
      cancelled = true
    }
  }, [isPending, userId])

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
    () => ({
      session,
      isPending,
      isDemo,
      isAdmin,
      isAdminPending,
      refetch: refresh,
      signOut,
    }),
    [session, isPending, isDemo, isAdmin, isAdminPending, refresh, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
