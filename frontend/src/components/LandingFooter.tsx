import { Box, Container, Stack, Typography } from '@mui/material'
import { durations } from '../lib/motion'
import { Logo } from './Logo'

const links = [
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'FAQ', href: '#faq' },
]

export function LandingFooter() {
  return (
    <Box
      component="footer"
      sx={{
        borderTop: '1px solid',
        borderColor: 'divider',
        py: { xs: 5, md: 6 },
      }}
    >
      <Container maxWidth="lg">
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={{ xs: 3, sm: 3 }}
          sx={{
            justifyContent: 'space-between',
            alignItems: { xs: 'flex-start', sm: 'center' },
          }}
        >
          <Box>
            <Logo fontSize="1.25rem" />
            <Typography
              variant="body2"
              sx={{ mt: 1, color: 'text.secondary' }}
            >
              An AI agent for thinking out loud.
            </Typography>
          </Box>

          <Stack
            component="nav"
            aria-label="Footer"
            direction="row"
            spacing={3}
          >
            {links.map((link) => (
              <Box
                key={link.href}
                component="a"
                href={link.href}
                sx={{
                  color: 'text.secondary',
                  textDecoration: 'none',
                  typography: 'body2',
                  display: 'inline-flex',
                  alignItems: 'center',
                  minHeight: 44,
                  transition: `color ${durations.hover}ms ease`,
                  '&:hover': { color: 'text.primary' },
                }}
              >
                {link.label}
              </Box>
            ))}
          </Stack>
        </Stack>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{
            justifyContent: 'space-between',
            mt: 3,
            pt: 3,
            borderTop: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            © 2026 Mira
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            demo1 · demo project
          </Typography>
        </Stack>
      </Container>
    </Box>
  )
}
