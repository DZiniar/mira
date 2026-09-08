import { Box, Container, Paper, Stack, Typography } from '@mui/material'
import { radii } from '../theme'
import { ChatProvider } from '../components/chat/ChatProvider'
import { ChatThread } from '../components/chat/ChatThread'
import { TokenUsage } from '../components/chat/TokenUsage'

export function Dashboard() {
  return (
    <Container
      maxWidth="lg"
      component="main"
      sx={{
        flex: 1,
        minHeight: 0,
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
          minWidth: 0,
          minHeight: { xs: 480, md: 0 },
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
          <TokenUsage />
        </Stack>

        <ChatProvider>
          <ChatThread />
        </ChatProvider>
      </Paper>
    </Container>
  )
}
