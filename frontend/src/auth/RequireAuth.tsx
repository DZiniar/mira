import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { Box, CircularProgress } from '@mui/material'
import { useAuth } from './useAuth'

/**
 * Keeps authenticated-only pages from flashing their content before the
 * session check finishes, then sends guests to the login page.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, isPending } = useAuth()

  if (isPending) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <CircularProgress size={28} aria-label="Checking session" />
      </Box>
    )
  }

  if (!session) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}
