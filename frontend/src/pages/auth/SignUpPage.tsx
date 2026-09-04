import { Navigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { AuthForm } from '../../components/auth/AuthForm'
import { AuthPageLayout } from './AuthPageLayout'

export function SignUpPage() {
  const { session, isPending } = useAuth()

  if (!isPending && session) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <AuthPageLayout
      title="Create your account"
      description="Save your conversations and pick up on any device."
    >
      <AuthForm mode="signup" />
    </AuthPageLayout>
  )
}
