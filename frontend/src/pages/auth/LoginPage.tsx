import { Box } from '@mui/material'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { AuthForm } from '../../components/auth/AuthForm'
import { AuthPageLayout } from './AuthPageLayout'

export function LoginPage() {
  const { session, isPending } = useAuth()

  if (!isPending && session) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <AuthPageLayout
      title="Welcome back"
      description="Sign in to continue your conversations with Mira."
    >
      {/* Waiting on the session check: mounting the form here would flash its
          autoFocus before a signed-in visitor is redirected away. */}
      {isPending ? <Box sx={{ minHeight: 260 }} aria-hidden="true" /> : <AuthForm mode="signin" />}
    </AuthPageLayout>
  )
}
