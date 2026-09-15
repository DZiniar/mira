import { Box, Paper, Stack, Typography } from '@mui/material'
import { MoreHorizRounded, SendRounded } from '@mui/icons-material'
import type { Theme } from '@mui/material/styles'
import { cardShadow, floatShadow, radii } from '../theme'

const agentBubble = {
  alignSelf: 'flex-start',
  backgroundColor: 'grey.50',
  color: 'text.primary',
  borderRadius: `${radii.surface}px ${radii.surface}px ${radii.surface}px ${radii.subtle}px`,
  px: 2,
  py: 1.5,
  maxWidth: '88%',
} as const

const userBubble = {
  alignSelf: 'flex-end',
  backgroundColor: 'primary.main',
  color: 'primary.contrastText',
  borderRadius: `${radii.surface}px ${radii.surface}px ${radii.subtle}px ${radii.surface}px`,
  px: 2,
  py: 1.5,
  maxWidth: '88%',
} as const

export function ChatPreview() {
  return (
    <Box
      role="img"
      aria-label="Chat preview: a conversation with Mira about planning a two-week landing page launch."
      sx={{
        position: 'relative',
        width: '100%',
        maxWidth: 480,
        mx: 'auto',
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          top: -16,
          insetInlineEnd: { xs: 16, sm: 24 },
          zIndex: 2,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 1,
          px: 2,
          py: 1,
          borderRadius: `${radii.subtle}px`,
          border: '1px solid',
          borderColor: 'divider',
          backgroundColor: 'background.paper',
          boxShadow: (theme: Theme) => floatShadow(theme.palette.mode),
          fontSize: '0.8125rem',
          fontWeight: 500,
        }}
      >
        <Box
          aria-hidden="true"
          sx={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            backgroundColor: 'primary.main',
          }}
        />
        Context kept
      </Box>

      <Paper
        elevation={0}
        sx={{
          borderRadius: `${radii.surface}px`,
          border: '1px solid',
          borderColor: 'divider',
          backgroundColor: 'background.paper',
          overflow: 'hidden',
          boxShadow: (theme: Theme) => cardShadow(theme.palette.mode),
        }}
      >
        <Stack
          direction="row"
          spacing={1.5}
          sx={{
            alignItems: 'center',
            px: 3,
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
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 600, lineHeight: 1.2 }}>
              Mira
            </Typography>
            <Stack
              direction="row"
              spacing={1}
              sx={{ alignItems: 'center', mt: 0.5 }}
            >
              <Box
                aria-hidden="true"
                sx={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  backgroundColor: 'primary.main',
                }}
              />
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Online
              </Typography>
            </Stack>
          </Box>
          <MoreHorizRounded
            fontSize="small"
            sx={{ color: 'text.secondary' }}
            aria-hidden="true"
          />
        </Stack>

        <Stack
          spacing={1.5}
          sx={{
            px: 3,
            py: 3,
            minHeight: 256,
          }}
          aria-hidden="true"
        >
          <Box sx={userBubble}>
            <Typography variant="body2">
              Help me plan a two-week landing page launch.
            </Typography>
          </Box>

          <Box sx={agentBubble}>
            <Typography variant="body2">
              Let&apos;s start with what needs to be true on launch day. Then we
              can work backwards into a day-by-day plan.
            </Typography>
          </Box>

          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ flexWrap: 'wrap', pt: 0.5 }}
          >
            {['Start with goals', 'Start with the deadline'].map((label) => (
              <Box
                key={label}
                sx={{
                  px: 1.5,
                  py: 0.5,
                  borderRadius: `${radii.subtle}px`,
                  border: '1px solid',
                  borderColor: 'divider',
                  fontSize: '0.8125rem',
                  color: 'text.secondary',
                  whiteSpace: 'nowrap',
                }}
              >
                {label}
              </Box>
            ))}
          </Stack>

          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', pt: 0.5 }}
          >
            {[0, 0.15, 0.3].map((delay) => (
              <Box
                key={delay}
                sx={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  backgroundColor: 'text.secondary',
                  animation: `mira-typing 1.2s ease-in-out ${delay}s infinite`,
                }}
              />
            ))}
          </Stack>
        </Stack>

        <Stack
          direction="row"
          spacing={1}
          sx={{
            alignItems: 'center',
            mx: 3,
            mb: 3,
            pl: 2,
            pr: 1,
            py: 1,
            borderRadius: `${radii.control}px`,
            border: '1px solid',
            borderColor: 'divider',
            backgroundColor: 'background.paper',
          }}
          aria-hidden="true"
        >
          <Typography
            variant="body2"
            sx={{ flex: 1, color: 'text.secondary' }}
          >
            Ask Mira anything…
          </Typography>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: `${radii.control}px`,
              backgroundColor: 'primary.main',
              color: 'primary.contrastText',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <SendRounded fontSize="small" />
          </Box>
        </Stack>
      </Paper>
    </Box>
  )
}
