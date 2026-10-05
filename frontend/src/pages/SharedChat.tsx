import { useEffect, useState } from 'react'
import { Link as RouterLink, useParams } from 'react-router-dom'
import {
  Alert,
  AppBar,
  Box,
  Button,
  CircularProgress,
  Container,
  Paper,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material'
import { fetchSharedChatThread } from '../lib/chat-share'
import { chartPartIndex, toMessageParts } from '../lib/chat-charts'
import type { ChatThreadDetail } from '../lib/chat-threads'
import { agentName } from '../lib/agents'
import { Logo } from '../components/Logo'
import { MessageChart } from '../components/chat/MessageChart'
import { MarkdownText } from '../components/chat/MarkdownText'
import { alpha } from '@mui/material/styles'
import { radii } from '../theme'

const userBubble = {
  alignSelf: 'flex-end',
  backgroundColor: 'primary.main',
  color: 'primary.contrastText',
  borderRadius: `${radii.surface}px ${radii.surface}px ${radii.subtle}px ${radii.surface}px`,
  px: 2,
  py: 1.5,
  maxWidth: { xs: '92%', md: '82%' },
} as const

const assistantBubble = {
  alignSelf: 'flex-start',
  backgroundColor: 'grey.50',
  color: 'text.primary',
  borderRadius: `${radii.surface}px ${radii.surface}px ${radii.surface}px ${radii.subtle}px`,
  px: 2,
  py: 1.5,
  maxWidth: { xs: '92%', md: '82%' },
} as const

/**
 * Read-only public view of a shared conversation. The token is the only key:
 * the API returns the thread without checking the session.
 */
export function SharedChat() {
  const { token } = useParams<{ token: string }>()
  const [thread, setThread] = useState<ChatThreadDetail | null>(null)
  const [failed, setFailed] = useState(false)
  const missingToken = !token
  // A shared custom conversation keeps the name the agent had when it replied.
  const assistantName = thread
    ? (thread.agentName ?? agentName(thread.agentId) ?? 'Mira')
    : 'Mira'

  useEffect(() => {
    if (!token) return

    let cancelled = false
    fetchSharedChatThread(token).then(
      (next) => {
        if (!cancelled) setThread(next)
      },
      () => {
        if (!cancelled) setFailed(true)
      },
    )

    return () => {
      cancelled = true
    }
  }, [token])

  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <AppBar
        position="static"
        elevation={0}
        sx={{
          backgroundColor: (theme) =>
            alpha(theme.palette.background.default, 0.9),
          backdropFilter: 'blur(14px)',
          borderBottom: '1px solid',
          borderColor: 'divider',
          color: 'text.primary',
        }}
      >
        <Container maxWidth="md">
          <Toolbar
            disableGutters
            sx={{ minHeight: { xs: 64, md: 72 }, justifyContent: 'space-between' }}
          >
            <Box
              component={RouterLink}
              to="/"
              aria-label="Mira — home"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                minHeight: 48,
                color: 'inherit',
                textDecoration: 'none',
              }}
            >
              <Logo />
            </Box>
            <Stack direction="row" spacing={1}>
              <Button
                component={RouterLink}
                to="/login"
                color="inherit"
                sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
              >
                Log in
              </Button>
              <Button component={RouterLink} to="/signup" variant="contained">
                Start free
              </Button>
            </Stack>
          </Toolbar>
        </Container>
      </AppBar>

      <Container
        maxWidth="md"
        component="main"
        sx={{ flex: 1, py: { xs: 3, md: 5 } }}
      >
        {missingToken || failed ? (
          <Paper
            elevation={0}
            sx={{
              p: { xs: 3, md: 5 },
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: `${radii.surface}px`,
            }}
          >
            <Typography variant="h3" component="h1" sx={{ mb: 1 }}>
              This link does not work
            </Typography>
            <Typography variant="body1" sx={{ color: 'text.secondary' }}>
              The conversation was removed or the link is incomplete.
            </Typography>
          </Paper>
        ) : !thread ? (
          <Stack sx={{ alignItems: 'center', py: 8 }}>
            <CircularProgress size={28} />
            <Typography variant="body2" sx={{ mt: 2, color: 'text.secondary' }}>
              Opening the conversation…
            </Typography>
          </Stack>
        ) : (
          <Paper
            elevation={0}
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: `${radii.surface}px`,
              backgroundColor: 'background.paper',
              overflow: 'hidden',
            }}
          >
            <Box
              sx={{
                px: { xs: 2, md: 3 },
                py: 2,
                borderBottom: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Typography variant="overline" component="p" sx={{ color: 'text.secondary' }}>
                Shared conversation
              </Typography>
              <Typography variant="h3" component="h1" sx={{ mt: 0.5 }}>
                {thread.title}
              </Typography>
            </Box>

            <Stack
              spacing={2}
              sx={{ px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}
            >
              {thread.messages.length === 0 ? (
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  This conversation has no messages yet.
                </Typography>
              ) : (
                thread.messages.map((message) =>
                  message.role === 'user' ? (
                    <Box key={message.id} sx={userBubble}>
                      <MarkdownText text={message.content} />
                    </Box>
                  ) : (
                    <Stack
                      key={message.id}
                      direction="row"
                      spacing={1.5}
                      sx={{ alignItems: 'flex-start' }}
                    >
                      <Box
                        aria-hidden="true"
                        sx={{
                          width: 32,
                          height: 32,
                          flexShrink: 0,
                          borderRadius: `${radii.control}px`,
                          backgroundColor: 'primary.main',
                          color: 'primary.contrastText',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: '0.875rem',
                          fontWeight: 600,
                        }}
                      >
                        {assistantName.trim().charAt(0).toUpperCase() || 'M'}
                      </Box>
                      <Box sx={assistantBubble}>
                        <Typography
                          variant="caption"
                          component="p"
                          sx={{
                            display: 'block',
                            color: 'text.secondary',
                            fontWeight: 600,
                            mb: 0.5,
                          }}
                        >
                          {assistantName}
                        </Typography>
                        {toMessageParts(message.content, message.charts).map(
                          (part, index) =>
                            part.type === 'text' ? (
                              <Box key={index} sx={{ mt: index > 0 ? 1.5 : 0 }}>
                                <MarkdownText text={part.text} />
                              </Box>
                            ) : (
                              <MessageChart
                                key={index}
                                chart={part.data}
                                index={chartPartIndex(part.id)}
                              />
                            ),
                        )}
                      </Box>
                    </Stack>
                  ),
                )
              )}
            </Stack>

            <Alert
              severity="info"
              icon={false}
              sx={{
                borderRadius: 0,
                borderTop: '1px solid',
                borderColor: 'divider',
                '& .MuiAlert-message': { width: '100%' },
              }}
            >
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={2}
                sx={{ alignItems: { xs: 'flex-start', sm: 'center' } }}
              >
                <Typography variant="body2" sx={{ flex: 1 }}>
                  This is a read-only copy. Start your own conversation with{' '}
                  {assistantName}.
                </Typography>
                <Button
                  component={RouterLink}
                  to="/signup"
                  variant="contained"
                  size="small"
                >
                  Try Mira
                </Button>
              </Stack>
            </Alert>
          </Paper>
        )}
      </Container>
    </Box>
  )
}
