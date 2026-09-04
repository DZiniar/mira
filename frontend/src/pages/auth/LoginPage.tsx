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
      <AuthForm mode="signin" />
    </AuthPageLayout>
  )
}
