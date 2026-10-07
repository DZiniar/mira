import { useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Divider,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { GitHub, Google } from '@mui/icons-material'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { authClient } from '../../lib/auth-client'
import { useAuth } from '../../auth/useAuth'
import { usePublicConfig } from '../../lib/usePublicConfig'
import { useTopProgress } from '../../lib/useTopProgress'
import type { SocialProvider } from '../../lib/api'

export type AuthFormMode = 'signin' | 'signup'

function messageFrom(error: { message?: string } | null): string {
  return error?.message || 'Something went wrong. Please try again.'
}

export function AuthForm({ mode }: { mode: AuthFormMode }) {
  const navigate = useNavigate()
  const { refetch } = useAuth()
  const { start, stop } = useTopProgress()
  const config = usePublicConfig()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const socialProviders = config?.socialProviders ?? []
  const demo = config?.demo ?? null
  const isSignUp = mode === 'signup'

  const fillDemoCredentials = () => {
    if (!demo) return
    setError(null)
    setEmail(demo.email)
    setPassword(demo.password)
  }

  const complete = async () => {
    await refetch()
    navigate('/dashboard', { replace: true })
  }

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (isSignUp && password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setPending(true)
    start()
    try {
      const result = isSignUp
        ? await authClient.signUp.email({
            // better-auth requires a display name. We no longer ask for one,
            // so the email local part becomes the default.
            name: email.trim().split('@')[0] || 'Mira user',
            email: email.trim(),
            password,
          })
        : await authClient.signIn.email({
            email: email.trim(),
            password,
          })

      if (result.error) {
        setError(messageFrom(result.error))
        return
      }
      await complete()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setPending(false)
      stop()
    }
  }

  const handleSocial = async (provider: SocialProvider) => {
    setError(null)
    setPending(true)
    start()
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: `${window.location.origin}/dashboard`,
      })
      if (result.error) {
        setError(messageFrom(result.error))
        setPending(false)
        stop()
      }
      // On success the browser is redirected to the provider.
    } catch {
      setError('Network error. Please try again.')
      setPending(false)
      stop()
    }
  }

  return (
    <>
      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {socialProviders.length > 0 && (
        <>
          <Stack spacing={2}>
            {socialProviders.includes('google') && (
              <Button
                variant="outlined"
                fullWidth
                startIcon={<Google />}
                disabled={pending}
                onClick={() => void handleSocial('google')}
              >
                Continue with Google
              </Button>
            )}
            {socialProviders.includes('github') && (
              <Button
                variant="outlined"
                fullWidth
                startIcon={<GitHub />}
                disabled={pending}
                onClick={() => void handleSocial('github')}
              >
                Continue with GitHub
              </Button>
            )}
          </Stack>
          <Divider sx={{ my: 3 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              or use email
            </Typography>
          </Divider>
        </>
      )}

      <Box
        component="form"
        noValidate
        onSubmit={(event) => void handleEmailSubmit(event)}
      >
        <Stack spacing={2}>
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            fullWidth
            disabled={pending}
            autoFocus
          />
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            fullWidth
            disabled={pending}
            helperText={isSignUp ? 'At least 8 characters.' : undefined}
          />
        </Stack>

        <Button
          type="submit"
          variant="contained"
          fullWidth
          disabled={pending}
          sx={{ mt: 2 }}
        >
          {pending ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
        </Button>
      </Box>

      {!isSignUp && demo && (
        <Typography
          variant="body2"
          component="p"
          sx={{ mt: 2, color: 'text.secondary', textAlign: 'center' }}
        >
          Or{' '}
          <Link
            component="button"
            type="button"
            variant="inherit"
            underline="always"
            sx={{ fontWeight: 600 }}
            onClick={fillDemoCredentials}
          >
            use demo access
          </Link>
          .
        </Typography>
      )}

      <Typography
        variant="body2"
        component="p"
        sx={{ mt: 3, color: 'text.secondary', textAlign: 'center' }}
      >
        {isSignUp ? 'Already have an account?' : 'New to Mira?'}{' '}
        <Link
          component={RouterLink}
          to={isSignUp ? '/login' : '/signup'}
          underline="hover"
        >
          {isSignUp ? 'Sign in' : 'Create one'}
        </Link>
      </Typography>
    </>
  )
}
