import { useState } from 'react'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import {
  BrightnessAutoRounded,
  DarkModeRounded,
  LightModeRounded,
  LogoutRounded,
  SaveRounded,
} from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import type { Theme } from '@mui/material/styles'
import { useAuth } from '../auth/useAuth'
import { useColorMode, type ColorModePreference } from '../lib/color-mode-context'
import { setAgentMode, useAgentMode } from '../lib/agent-mode'
import {
  setChatTitleMode,
  useChatTitleMode,
} from '../lib/chat-title-mode'
import { authClient } from '../lib/auth-client'
import { usePublicConfig } from '../lib/usePublicConfig'
import { useTopProgress } from '../lib/useTopProgress'
import { cardShadow, radii } from '../theme'

const cardSx = {
  p: { xs: 3, md: 4 },
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: `${radii.surface}px`,
  backgroundColor: 'background.paper',
  boxShadow: (theme: Theme) => cardShadow(theme.palette.mode),
} as const

const sectionTitleSx = { fontSize: '1.125rem', mb: 0.5 } as const

export function Settings() {
  const navigate = useNavigate()
  const { session, isDemo, signOut, refetch } = useAuth()
  const { preference, setPreference } = useColorMode()
  const { start, stop } = useTopProgress()
  const agentMode = useAgentMode()
  const titleMode = useChatTitleMode()
  const publicConfig = usePublicConfig()
  // Unknown while the config loads; live replies need a wired-up service.
  const liveAvailable = publicConfig?.agentServiceEnabled
  const mockActive = agentMode === 'mock' || liveAvailable === false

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
            Appearance
          </Typography>
          <Typography
            variant="body2"
            component="p"
            sx={{ color: 'text.secondary', mb: 2 }}
          >
            Choose how Mira looks. System follows your device setting and
            changes with it.
          </Typography>

          <ToggleButtonGroup
            exclusive
            size="small"
            value={preference}
            onChange={(_event, next: ColorModePreference | null) => {
              if (next) setPreference(next)
            }}
            aria-label="Color theme"
            sx={{
              '& .MuiToggleButton-root': {
                minHeight: 44,
                px: 2,
                gap: 1,
                textTransform: 'none',
                fontWeight: 500,
                color: 'text.secondary',
                borderColor: 'divider',
                '&.Mui-selected': { color: 'text.primary' },
              },
            }}
          >
            <ToggleButton value="system">
              <BrightnessAutoRounded fontSize="small" />
              System
            </ToggleButton>
            <ToggleButton value="light">
              <LightModeRounded fontSize="small" />
              Light
            </ToggleButton>
            <ToggleButton value="dark">
              <DarkModeRounded fontSize="small" />
              Dark
            </ToggleButton>
          </ToggleButtonGroup>
        </Paper>

        <Paper elevation={0} sx={cardSx}>
          <Typography variant="h3" component="h2" sx={sectionTitleSx}>
            Agent
          </Typography>
          <Typography
            variant="body2"
            component="p"
            sx={{ color: 'text.secondary', mb: 2 }}
          >
            Choose who writes the replies. The mock returns canned answers and
            spends no tokens.
          </Typography>

          <Stack
            direction="row"
            spacing={2}
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Use mock agent
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {liveAvailable === false
                  ? 'The live agent is not configured, so mock answers are always used.'
                  : mockActive
                    ? 'Canned answers; no model calls.'
                    : 'Live model via OpenCode Go.'}
              </Typography>
            </Box>
            <FormControlLabel
              label="Mock"
              labelPlacement="start"
              sx={{ mr: 0, gap: 1, flexShrink: 0 }}
              control={
                <Switch
                  checked={mockActive}
                  disabled={liveAvailable !== true}
                  onChange={(event) => {
                    setAgentMode(event.target.checked ? 'mock' : 'live')
                  }}
                />
              }
            />
          </Stack>

          <Divider sx={{ my: 3 }} />

          <Stack
            direction="row"
            spacing={2}
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Name chats with the agent
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {liveAvailable === false
                  ? 'Needs the live agent; without it the first 60 characters of the first message are used.'
                  : titleMode === 'agent'
                    ? 'The model writes a short title for each new chat.'
                    : 'Titles come from the first 60 characters of the first message.'}
              </Typography>
            </Box>
            <FormControlLabel
              label="Agent"
              labelPlacement="start"
              sx={{ mr: 0, gap: 1, flexShrink: 0 }}
              control={
                <Switch
                  checked={titleMode === 'agent'}
                  disabled={liveAvailable !== true}
                  onChange={(event) => {
                    setChatTitleMode(event.target.checked ? 'agent' : 'prompt')
                  }}
                />
              }
            />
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
