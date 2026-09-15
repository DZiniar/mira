import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Divider,
  Link,
  Stack,
  Typography,
} from '@mui/material'
import { CheckRounded } from '@mui/icons-material'
import { Link as RouterLink, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { authClient } from '../../lib/auth-client'
import { useTopProgress } from '../../lib/useTopProgress'
import { radii } from '../../theme'
import { AuthPageLayout } from './AuthPageLayout'

const perks = [
  'No email, password, or sign-up form',
  'Your conversation stays for 30 days',
  'Turn it into a full account whenever you like',
]

export function DemoPage() {
  const navigate = useNavigate()
  const { session, isPending, refetch } = useAuth()
  const { start, stop } = useTopProgress()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isPending && session) {
    return <Navigate to="/dashboard" replace />
  }

  const handleDemo = async () => {
    setError(null)
    setPending(true)
    start()
    try {
      const result = await authClient.signIn.anonymous()
      if (result.error) {
        setError(result.error.message || 'Could not start a demo session.')
        return
      }
      await refetch()
      navigate('/dashboard', { replace: true })
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setPending(false)
      stop()
    }
  }

  return (
    <AuthPageLayout
      title="Try Mira without an account"
      description="A demo session gives you the full experience right away. No email, no password."
    >
      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      <Stack spacing={2} sx={{ mb: 3 }}>
        {perks.map((perk) => (
          <Stack
            key={perk}
            direction="row"
            spacing={1.5}
            sx={{ alignItems: 'flex-start' }}
          >
            <CheckRounded
              fontSize="small"
              sx={{ color: 'primary.main', mt: 0.25 }}
              aria-hidden="true"
            />
            <Typography variant="body2">{perk}</Typography>
          </Stack>
        ))}
      </Stack>

      <Button
        variant="contained"
        fullWidth
        disabled={pending}
        onClick={() => void handleDemo()}
      >
        {pending ? 'Setting up…' : 'Start demo session'}
      </Button>

      <Box
        sx={{
          mt: 3,
          p: 2,
          backgroundColor: (theme) => theme.palette.action.hover,
          borderRadius: `${radii.surface}px`,
        }}
      >
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Demo sessions are labeled “Demo” in the app so you always know which
          account you are using.
        </Typography>
      </Box>

      <Divider sx={{ my: 3 }} />

      <Stack spacing={2}>
        <Button component={RouterLink} to="/login" variant="outlined" fullWidth>
          Sign in instead
        </Button>
        <Typography
          variant="body2"
          component="p"
          sx={{ color: 'text.secondary', textAlign: 'center' }}
        >
          Want to keep your history?{' '}
          <Link component={RouterLink} to="/signup" underline="hover">
            Create an account
          </Link>
        </Typography>
      </Stack>
    </AuthPageLayout>
  )
}
