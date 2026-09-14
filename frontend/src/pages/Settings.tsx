import { useState } from 'react'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { LogoutRounded, SaveRounded } from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { authClient } from '../lib/auth-client'
import { useTopProgress } from '../lib/useTopProgress'
import { radii } from '../theme'

const cardSx = {
  p: { xs: 3, md: 4 },
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: `${radii.surface}px`,
  backgroundColor: 'background.paper',
  boxShadow:
    '0 1px 2px rgba(29, 26, 21, 0.04), 0 28px 64px -36px rgba(29, 26, 21, 0.2)',
} as const

const sectionTitleSx = { fontSize: '1.125rem', mb: 0.5 } as const

export function Settings() {
  const navigate = useNavigate()
  const { session, isDemo, signOut, refetch } = useAuth()
  const { start, stop } = useTopProgress()

  const currentName = session?.user.name ?? ''
  const [draft, setDraft] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const name = draft ?? currentName
  const trimmedName = name.trim()
  const dirty = draft !== null && trimmedName !== currentName && trimmedName.length > 0
  const initial = currentName.trim().charAt(0).toUpperCase() || '?'

  const handleSave = async () => {
    start()
    setSaving(true)
    setError(null)
    setSaved(false)

    try {
      const result = await authClient.updateUser({ name: trimmedName })
      if (result.error) {
        setError(result.error.message || 'Could not update your profile.')
        return
      }
      await refetch()
      setDraft(null)
      setSaved(true)
    } catch {
      setError('Could not update your profile. Please try again.')
    } finally {
      setSaving(false)
      stop()
    }
  }

  return (
    <Container
      maxWidth="md"
      component="main"
      sx={{ flex: 1, py: { xs: 3, md: 4 } }}
    >
      <Box sx={{ mb: { xs: 3, md: 4 } }}>
        <Typography variant="overline" sx={{ color: 'text.secondary' }}>
          Workspace
        </Typography>
        <Typography variant="h3" component="h1" sx={{ mt: 0.5, mb: 1 }}>
          Settings
        </Typography>
        <Typography
          variant="body2"
          component="p"
          sx={{ color: 'text.secondary', maxWidth: 520 }}
        >
          Manage the details of your Mira account and the current session.
        </Typography>
      </Box>

      <Stack spacing={3}>
        <Paper elevation={0} sx={cardSx}>
          <Stack
            direction="row"
            spacing={2}
            sx={{ alignItems: 'center', mb: 3 }}
          >
            <Avatar
              sx={{
                width: 56,
                height: 56,
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                fontWeight: 600,
                fontSize: '1.25rem',
              }}
            >
              {initial}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h3" component="h2" sx={sectionTitleSx}>
                Profile
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                The name shown in your workspace.
              </Typography>
            </Box>
          </Stack>

          <Stack spacing={2}>
            <TextField
              label="Display name"
              fullWidth
              value={name}
              onChange={(event) => {
                setDraft(event.target.value)
                setSaved(false)
                setError(null)
              }}
              disabled={saving}
              slotProps={{ htmlInput: { maxLength: 60 } }}
              helperText="Used in the workspace and in your account menu."
            />
            <TextField
              label="Email"
              fullWidth
              value={session?.user.email ?? ''}
              disabled
              helperText={
                isDemo
                  ? 'Demo sessions are temporary and have no email attached.'
                  : 'Email is used to sign in and cannot be changed here.'
              }
            />
          </Stack>

          {saved && (
            <Alert severity="success" sx={{ mt: 2 }}>
              Profile saved.
            </Alert>
          )}
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}

          <Stack
            direction="row"
            sx={{ justifyContent: 'flex-end', mt: 2 }}
          >
            <Button
              variant="contained"
              startIcon={<SaveRounded />}
              disabled={!dirty || saving}
              onClick={() => void handleSave()}
            >
              Save changes
            </Button>
          </Stack>
        </Paper>

        <Paper elevation={0} sx={cardSx}>
          <Typography variant="h3" component="h2" sx={sectionTitleSx}>
            Session
          </Typography>
          <Typography
            variant="body2"
            component="p"
            sx={{ color: 'text.secondary', mb: 2 }}
          >
            You are signed in to this browser. Signing out clears the session
            on this device.
          </Typography>

          <Stack
            direction="row"
            spacing={2}
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {isDemo ? 'Demo session' : 'Registered account'}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {isDemo
                  ? 'Temporary access without an email or password.'
                  : session?.user.email}
              </Typography>
            </Box>
            {isDemo && <Chip label="Demo" size="small" color="secondary" />}
          </Stack>

          <Divider sx={{ my: 3 }} />

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{
              alignItems: { xs: 'stretch', sm: 'center' },
              justifyContent: 'space-between',
            }}
          >
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Sign out of Mira on this device.
            </Typography>
            <Button
              variant="outlined"
              startIcon={<LogoutRounded />}
              onClick={() => {
                void signOut().then(() => navigate('/', { replace: true }))
              }}
            >
              Sign out
            </Button>
          </Stack>
        </Paper>
      </Stack>
    </Container>
  )
}
