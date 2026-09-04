import { createAuthClient } from 'better-auth/react'
import { anonymousClient } from 'better-auth/client/plugins'

export const authClient = createAuthClient({
  // Empty in development: the Vite proxy keeps requests same-origin.
  baseURL: import.meta.env.VITE_API_URL || undefined,
  plugins: [anonymousClient()],
})

export type AuthSession = typeof authClient.$Infer.Session
