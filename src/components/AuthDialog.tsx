import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  Divider,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  CloseRounded,
  GitHub,
  Google,
  PersonOutlineRounded,
} from '@mui/icons-material'
import { authClient } from '../lib/auth-client'
import { getPublicConfig, type PublicConfig } from '../lib/api'
import { useAuth } from '../auth/useAuth'
import { radii } from '../theme'

export type AuthMode = 'signin' | 'signup'

type AuthDialogProps = {
  open: boolean
  mode: AuthMode
  onClose: () => void
}

type PendingAction = 'email' | 'social' | 'demo' | null

function messageFrom(error: { message?: string } | null): string {
  return error?.message || 'Something went wrong. Please try again.'
}

export function AuthDialog({ open, mode, onClose }: AuthDialogProps) {
  const { session, isDemo, refetch, signOut } = useAuth()
  const [currentMode, setCurrentMode] = useState<AuthMode>(mode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState<PendingAction>(null)
  const [error, setError] = useState<string | null>(null)
  const [config, setConfig] = useState<PublicConfig | null>(null)

  useEffect(() => {
    if (!open || config) return
    let cancelled = false
    getPublicConfig()
      .then((value) => {
        if (!cancelled) setConfig(value)
      })
      .catch(() => {
        if (!cancelled) {
          setConfig({ socialProviders: [], demoAccess: true })
        }
      })
    return () => {
      cancelled = true
    }
  }, [open, config])

  const finish = async () => {
    await refetch()
    onClose()
  }

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (currentMode === 'signup' && !name.trim()) {
      setError('Please enter your name.')
      return
    }
    if (currentMode === 'signup' && password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setPending('email')
    try {
      const result =
        currentMode === 'signup'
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
      await finish()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setPending(null)
    }
  }

  const handleSocial = async (provider: 'google' | 'github') => {
    setError(null)
    setPending('social')
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: window.location.origin,
      })
      if (result.error) {
        setError(messageFrom(result.error))
        setPending(null)
      }
      // On success the browser is redirected to the provider.
    } catch {
      setError('Network error. Please try again.')
      setPending(null)
    }
  }

  const handleDemo = async () => {
    setError(null)
    setPending('demo')
    try {
      const result = await authClient.signIn.anonymous()
      if (result.error) {
        setError(messageFrom(result.error))
        return
      }
      await finish()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setPending(null)
    }
  }

  const reset = () => {
    setName('')
    setEmail('')
    setPassword('')
    setError(null)
    setPending(null)
  }

  const socialProviders = config?.socialProviders ?? []
  const busy = pending !== null

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      aria-labelledby="auth-title"
      aria-describedby="auth-description"
      slotProps={{
        transition: {
          onExited: reset,
        },
      }}
    >
      <DialogContent sx={{ p: { xs: 3, sm: 4 } }}>
        <IconButton
          aria-label="Close"
          onClick={onClose}
          disabled={busy}
          sx={{
            position: 'absolute',
            top: 12,
            right: 12,
            color: 'text.secondary',
          }}
        >
          <CloseRounded />
        </IconButton>

        {session ? (
          <Stack sx={{ alignItems: 'flex-start', py: 1 }}>
            <Avatar
              sx={{
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                width: 48,
                height: 48,
                mb: 2,
                fontWeight: 600,
              }}
            >
              {session.user.name.charAt(0).toUpperCase() || (
                <PersonOutlineRounded />
              )}
            </Avatar>
            <Typography
              id="auth-title"
              variant="h3"
              component="h2"
              sx={{ mb: 1.5 }}
            >
              You&apos;re signed in.
            </Typography>
            <Typography
              id="auth-description"
              variant="body2"
              sx={{ color: 'text.secondary' }}
            >
              {session.user.name}
              {session.user.email ? ` · ${session.user.email}` : ''}
            </Typography>
            {isDemo && (
              <Chip
                label="Demo session"
                size="small"
                color="secondary"
                sx={{ mt: 1.5 }}
              />
            )}
            <Stack direction="row" spacing={1} sx={{ mt: 3 }}>
              <Button variant="outlined" onClick={onClose}>
                Close
              </Button>
              <Button
                onClick={() => {
                  void signOut()
                  onClose()
                }}
              >
                Sign out
              </Button>
            </Stack>
          </Stack>
        ) : (
          <>
            <Typography
              id="auth-title"
              variant="h3"
              component="h2"
              sx={{ mb: 1.5, pr: 4 }}
            >
              {currentMode === 'signup' ? 'Create your account' : 'Welcome back'}
            </Typography>
            <Typography
              id="auth-description"
              variant="body2"
              sx={{ color: 'text.secondary' }}
            >
              {currentMode === 'signup'
                ? 'Save your conversations and pick up on any device.'
                : 'Sign in to continue your conversations with Mira.'}
            </Typography>

            {error && (
              <Alert severity="error" sx={{ mt: 3 }}>
                {error}
              </Alert>
            )}

            {socialProviders.length > 0 && (
              <Stack spacing={1.5} sx={{ mt: 3 }}>
                {socialProviders.includes('google') && (
                  <Button
                    variant="outlined"
                    fullWidth
                    startIcon={<Google />}
                    disabled={busy}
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
                    disabled={busy}
                    onClick={() => void handleSocial('github')}
                  >
                    Continue with GitHub
                  </Button>
                )}
              </Stack>
            )}

            {socialProviders.length > 0 && (
              <Divider sx={{ my: 3 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  or use email
                </Typography>
              </Divider>
            )}

            <Box
              component="form"
              noValidate
              onSubmit={(event) => void handleEmailSubmit(event)}
              sx={{ mt: socialProviders.length > 0 ? 0 : 3 }}
            >
              <Stack spacing={2}>
                {currentMode === 'signup' && (
                  <TextField
                    label="Name"
                    name="name"
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                    fullWidth
                    disabled={busy}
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
                  disabled={busy}
                  autoFocus={currentMode === 'signin'}
                />
                <TextField
                  label="Password"
                  name="password"
                  type="password"
                  autoComplete={
                    currentMode === 'signup'
                      ? 'new-password'
                      : 'current-password'
                  }
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  fullWidth
                  disabled={busy}
                  helperText={
                    currentMode === 'signup'
                      ? 'At least 8 characters.'
                      : undefined
                  }
                  autoFocus={currentMode === 'signup'}
                />
              </Stack>

              <Button
                type="submit"
                variant="contained"
                fullWidth
                disabled={busy}
                sx={{ mt: 2 }}
              >
                {pending === 'email'
                  ? 'Please wait…'
                  : currentMode === 'signup'
                    ? 'Create account'
                    : 'Sign in'}
              </Button>
            </Box>

            <Typography
              variant="body2"
              component="p"
              sx={{ mt: 2, color: 'text.secondary', textAlign: 'center' }}
            >
              {currentMode === 'signup'
                ? 'Already have an account?'
                : 'New to Mira?'}{' '}
              <Button
                size="small"
                onClick={() =>
                  setCurrentMode(currentMode === 'signup' ? 'signin' : 'signup')
                }
                sx={{
                  minHeight: 0,
                  p: 0,
                  verticalAlign: 'baseline',
                  color: 'primary.main',
                }}
              >
                {currentMode === 'signup' ? 'Sign in' : 'Create one'}
              </Button>
            </Typography>

            {config?.demoAccess !== false && (
              <>
                <Divider sx={{ my: 3 }} />
                <Box
                  sx={{
                    p: 2,
                    borderRadius: `${radii.control}px`,
                    backgroundColor: 'rgba(33, 29, 23, 0.04)',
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
                    sx={{ color: 'text.secondary', mb: 1.5 }}
                  >
                    Start a demo session. No email, no password — you can turn
                    it into a real account later.
                  </Typography>
                  <Button
                    variant="outlined"
                    size="small"
                    fullWidth
                    disabled={busy}
                    onClick={() => void handleDemo()}
                  >
                    {pending === 'demo' ? 'Setting up…' : 'Try demo access'}
                  </Button>
                </Box>
              </>
            )}

            <Typography
              variant="caption"
              component="p"
              sx={{ mt: 2, color: 'text.secondary', textAlign: 'center' }}
            >
              By continuing you agree to our Terms and Privacy Policy.
            </Typography>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
