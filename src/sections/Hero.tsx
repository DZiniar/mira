import { Box, Button, Container, Link, Stack, Typography } from '@mui/material'
import { ArrowForwardRounded, CheckRounded } from '@mui/icons-material'
import { Link as RouterLink } from 'react-router-dom'
import { ChatPreview } from '../components/ChatPreview'

type HeroProps = {
  onStart: () => void
}

export function Hero({ onStart }: HeroProps) {
  return (
    <Box
      component="section"
      id="top"
      sx={{
        position: 'relative',
        overflow: 'hidden',
        backgroundImage:
          'radial-gradient(60% 55% at 88% 0%, rgba(201, 104, 63, 0.12), transparent 70%), radial-gradient(50% 50% at 0% 25%, rgba(30, 91, 69, 0.09), transparent 70%)',
      }}
    >
      <Container maxWidth="lg" sx={{ pt: { xs: 8, md: 12 }, pb: { xs: 8, md: 12 } }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.05fr) minmax(0, 0.95fr)' },
            alignItems: 'center',
            columnGap: { md: 8 },
            rowGap: { xs: 8, md: 0 },
          }}
        >
          <Box>
            <Stack
              direction="row"
              spacing={1}
              sx={{ alignItems: 'center', mb: 3 }}
            >
              <Box
                aria-hidden="true"
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: 'secondary.main',
                }}
              />
              <Typography
                variant="overline"
                component="p"
                sx={{ color: 'text.secondary' }}
              >
                AI agent · Early access
              </Typography>
            </Stack>

            <Typography variant="h1" component="h1" sx={{ textWrap: 'balance' }}>
              Think out loud.{' '}
              <Box component="span" sx={{ color: 'primary.main' }}>
                Mira
              </Box>{' '}
              helps you make sense of it.
            </Typography>

            <Typography
              variant="body1"
              sx={{
                mt: 3,
                maxWidth: 520,
                fontSize: { xs: '1.0625rem', md: '1.1875rem' },
                color: 'text.secondary',
                textWrap: 'pretty',
              }}
            >
              An AI agent for conversations that lead somewhere. Ask questions,
              push back, test an idea — Mira keeps the thread and answers like a
              thoughtful collaborator, not a search box.
            </Typography>

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              sx={{ mt: 4 }}
            >
              <Button
                variant="contained"
                size="large"
                onClick={onStart}
                endIcon={<ArrowForwardRounded />}
                sx={{ minHeight: 52, px: 3 }}
              >
                Start a conversation
              </Button>
              <Button
                variant="outlined"
                size="large"
                href="#how-it-works"
                sx={{ minHeight: 52, px: 3 }}
              >
                See how it works
              </Button>
            </Stack>

            <Typography variant="body2" sx={{ mt: 2 }}>
              <Link component={RouterLink} to="/demo" underline="hover">
                Or try demo access
              </Link>{' '}
              <Box component="span" sx={{ color: 'text.secondary' }}>
                — no email needed.
              </Box>
            </Typography>

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={{ xs: 1, sm: 2 }}
              sx={{ mt: 4, color: 'text.secondary' }}
            >
              {['Free during beta', 'No credit card'].map((item) => (
                <Stack
                  key={item}
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: 'center' }}
                >
                  <CheckRounded fontSize="small" sx={{ color: 'primary.main' }} />
                  <Typography variant="body2">{item}</Typography>
                </Stack>
              ))}
            </Stack>
          </Box>

          <ChatPreview />
        </Box>
      </Container>
    </Box>
  )
}
