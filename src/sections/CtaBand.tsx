import { Box, Button, Container, Typography } from '@mui/material'
import { ArrowForwardRounded } from '@mui/icons-material'

type CtaBandProps = {
  onStart: () => void
}

export function CtaBand({ onStart }: CtaBandProps) {
  return (
    <Box
      component="section"
      id="start"
      sx={{ pt: { xs: 4, md: 6 }, pb: { xs: 9, md: 13 }, scrollMarginTop: 88 }}
    >
      <Container maxWidth="lg">
        <Box
          sx={{
            position: 'relative',
            overflow: 'hidden',
            borderRadius: { xs: '28px', md: '36px' },
            backgroundColor: 'primary.main',
            backgroundImage:
              'radial-gradient(70% 120% at 85% 10%, rgba(201, 104, 63, 0.35), transparent 60%), radial-gradient(60% 100% at 0% 100%, rgba(255, 255, 255, 0.08), transparent 60%)',
            color: '#FBF7EF',
            px: { xs: 3, sm: 6, md: 9 },
            py: { xs: 7, md: 10 },
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <Typography
            variant="overline"
            component="p"
            sx={{ color: 'rgba(251, 247, 239, 0.68)', mb: 2 }}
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
              mt: 2.5,
              maxWidth: 520,
              color: 'rgba(251, 247, 239, 0.78)',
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
              mt: 4,
              minHeight: 52,
              px: 3.5,
              backgroundColor: '#FBF7EF',
              color: 'primary.main',
              '&:hover': {
                backgroundColor: '#FFFFFF',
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
