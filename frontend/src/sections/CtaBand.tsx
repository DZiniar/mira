import { Box, Button, Container, Typography } from '@mui/material'
import { ArrowForwardRounded } from '@mui/icons-material'
import { alpha } from '@mui/material/styles'
import { doneAlpha, radii } from '../theme'

type CtaBandProps = {
  onStart: () => void
}

export function CtaBand({ onStart }: CtaBandProps) {
  return (
    <Box
      component="section"
      id="start"
      sx={{ pt: 0, pb: { xs: 5, md: 8 }, scrollMarginTop: 88 }}
    >
      <Container maxWidth="lg">
        <Box
          sx={{
            position: 'relative',
            overflow: 'hidden',
            borderRadius: { xs: `${radii.surface}px`, md: `${radii.panel}px` },
            backgroundColor: 'primary.main',
            backgroundImage: (theme) =>
              `radial-gradient(70% 120% at 85% 10%, ${doneAlpha(theme.palette.mode, 0.35)}, transparent 60%), radial-gradient(60% 100% at 0% 100%, ${alpha(theme.palette.common.white, 0.08)}, transparent 60%)`,
            color: 'primary.contrastText',
            px: { xs: 3, sm: 6, md: 8 },
            py: { xs: 5, md: 6 },
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <Typography
            variant="overline"
            component="p"
            sx={{
              color: (theme) =>
                alpha(theme.palette.primary.contrastText, 0.8),
              mb: 2,
            }}
          >
            Early access
          </Typography>

          <Typography
            variant="h2"
            component="h2"
            sx={{ maxWidth: 720, textWrap: 'balance' }}
          >
            Start with a question. Leave with a plan.
          </Typography>

          <Typography
            variant="body1"
            sx={{
              mt: 3,
              maxWidth: 520,
              color: (theme) =>
                alpha(theme.palette.primary.contrastText, 0.78),
              textWrap: 'pretty',
            }}
          >
            Mira is free during beta. Bring something you have been putting off
            and see where the conversation goes.
          </Typography>

          <Button
            size="large"
            onClick={onStart}
            endIcon={<ArrowForwardRounded />}
            sx={{
              mt: 3,
              minHeight: 52,
              px: 3,
              backgroundColor: 'primary.contrastText',
              color: 'primary.main',
              '&:hover': {
                backgroundColor: (theme) =>
                  alpha(theme.palette.primary.contrastText, 0.9),
              },
            }}
          >
            Start a conversation
          </Button>
        </Box>
      </Container>
    </Box>
  )
}
