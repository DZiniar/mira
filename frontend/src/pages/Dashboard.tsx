import { Box, Container, Paper, Stack, Typography } from '@mui/material'
import { radii } from '../theme'
import { ChatProvider } from '../components/chat/ChatProvider'
import { ChatThread } from '../components/chat/ChatThread'
import { TokenUsage } from '../components/chat/TokenUsage'
import { Logo } from '../components/Logo'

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
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Logo fontSize="1.375rem" />
            <Typography
              variant="caption"
              component="p"
              sx={{ mt: 0.5, color: 'text.secondary' }}
            >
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
