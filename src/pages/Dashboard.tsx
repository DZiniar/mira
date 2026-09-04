import { Box, Container, Paper, Stack, Typography } from '@mui/material'
import { AutoAwesomeRounded, SendRounded } from '@mui/icons-material'
import { DashboardHeader } from '../components/dashboard/DashboardHeader'
import { radii } from '../theme'

export function Dashboard() {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundImage:
          'radial-gradient(60% 45% at 90% 0%, rgba(201, 104, 63, 0.1), transparent 70%), radial-gradient(50% 50% at 0% 30%, rgba(30, 91, 69, 0.08), transparent 70%)',
      }}
    >
      <DashboardHeader />

      <Container
        maxWidth="lg"
        component="main"
        sx={{
          flex: 1,
          display: 'flex',
          py: { xs: 2, md: 4 },
        }}
      >
        <Paper
          elevation={0}
          sx={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minHeight: { xs: 480, md: 640 },
            overflow: 'hidden',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: `${radii.surface}px`,
            backgroundColor: 'background.paper',
            boxShadow:
              '0 1px 2px rgba(33, 29, 23, 0.04), 0 28px 64px -36px rgba(33, 29, 23, 0.24)',
          }}
        >
          <Stack
            direction="row"
            spacing={1.5}
            sx={{
              alignItems: 'center',
              px: { xs: 2, md: 3 },
              py: 2,
              borderBottom: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Box
              aria-hidden="true"
              sx={{
                width: 40,
                height: 40,
                borderRadius: `${radii.control}px`,
                backgroundColor: 'primary.main',
                color: 'primary.contrastText',
                display: 'grid',
                placeItems: 'center',
                fontSize: '1.0625rem',
                fontWeight: 600,
              }}
            >
              M
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                Mira
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                New conversation
              </Typography>
            </Box>
          </Stack>

          <Stack
            spacing={2}
            sx={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              px: { xs: 3, md: 6 },
              py: { xs: 6, md: 8 },
              textAlign: 'center',
            }}
          >
            <Box
              aria-hidden="true"
              sx={{
                width: 56,
                height: 56,
                borderRadius: `${radii.surface}px`,
                display: 'grid',
                placeItems: 'center',
                backgroundColor: 'rgba(30, 91, 69, 0.08)',
                color: 'primary.main',
              }}
            >
              <AutoAwesomeRounded />
            </Box>
            <Box sx={{ maxWidth: 420 }}>
              <Typography variant="h3" component="h1" sx={{ mb: 1 }}>
                Ready when you are
              </Typography>
              <Typography
                variant="body2"
                component="p"
                sx={{ color: 'text.secondary' }}
              >
                This is where your conversation with Mira will live. The chat
                panel is set up and waiting for the agent.
              </Typography>
            </Box>
          </Stack>

          <Box
            sx={{
              px: { xs: 2, md: 3 },
              pb: { xs: 2, md: 3 },
            }}
          >
            <Stack
              direction="row"
              spacing={1}
              sx={{
                alignItems: 'flex-end',
                pl: 2,
                pr: 1,
                py: 1,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: `${radii.control}px`,
                backgroundColor: '#FFFDF9',
              }}
            >
              <Typography
                variant="body2"
                sx={{ flex: 1, py: 1, color: 'text.secondary' }}
              >
                Ask Mira anything…
              </Typography>
              <Box
                aria-hidden="true"
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: `${radii.control}px`,
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  backgroundColor: 'rgba(33, 29, 23, 0.06)',
                  color: 'text.secondary',
                }}
              >
                <SendRounded fontSize="small" />
              </Box>
            </Stack>
            <Typography
              variant="caption"
              component="p"
              sx={{ mt: 1, color: 'text.secondary' }}
            >
              The composer is a placeholder until the chat is connected.
            </Typography>
          </Box>
        </Paper>
      </Container>
    </Box>
  )
}
