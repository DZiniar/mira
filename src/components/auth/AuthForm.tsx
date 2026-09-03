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
import { radii } from '../../theme'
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
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const socialProviders = config?.socialProviders ?? []
  const isSignUp = mode === 'signup'

  const complete = async () => {
    await refetch()
    navigate('/', { replace: true })
  }

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (isSignUp && !name.trim()) {
      setError('Please enter your name.')
      return
    }
    if (isSignUp && password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setPending(true)
    start()
    try {
      const result = isSignUp
        ? await authClient.signUp.email({
            name: name.trim(),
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
        callbackURL: `${window.location.origin}/`,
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
          {isSignUp && (
            <TextField
              label="Name"
              name="name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              fullWidth
              disabled={pending}
              autoFocus
            />
          )}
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
            autoFocus={!isSignUp}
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
          sx={{ mt: 3 }}
        >
          {pending ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
        </Button>
      </Box>

      <Typography
        variant="body2"
        component="p"
        sx={{ mt: 2, color: 'text.secondary', textAlign: 'center' }}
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

      <Divider sx={{ my: 3 }} />

      <Box
        sx={{
          p: 2,
          backgroundColor: 'rgba(33, 29, 23, 0.04)',
          borderRadius: `${radii.surface}px`,
        }}
      >
        <Typography
          variant="body2"
          component="p"
          sx={{ fontWeight: 600, mb: 1 }}
        >
          Just looking around?
        </Typography>
        <Typography
          variant="caption"
          component="p"
          sx={{ color: 'text.secondary', mb: 2 }}
        >
          Start a demo session. No email, no password — you can turn it into a
          real account later.
        </Typography>
        <Button
          component={RouterLink}
          to="/demo"
          variant="outlined"
          size="small"
          fullWidth
        >
          Try demo access
        </Button>
      </Box>
    </>
  )
}
