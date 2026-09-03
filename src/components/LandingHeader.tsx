import { AppBar, Box, Button, Container, Stack, Toolbar } from '@mui/material'
import { Logo } from './Logo'

const links = [
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'FAQ', href: '#faq' },
]

type LandingHeaderProps = {
  onStart: () => void
}

export function LandingHeader({ onStart }: LandingHeaderProps) {
  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        backgroundColor: 'rgba(247, 242, 232, 0.82)',
        backdropFilter: 'blur(14px)',
        borderBottom: '1px solid',
        borderColor: 'divider',
        color: 'text.primary',
      }}
    >
      <Container maxWidth="lg">
        <Toolbar
          disableGutters
          sx={{
            minHeight: { xs: 64, md: 76 },
            gap: { xs: 2, md: 4 },
            justifyContent: 'space-between',
          }}
        >
          <Box
            component="a"
            href="#top"
            aria-label="Mira — back to top"
            sx={{ textDecoration: 'none', color: 'inherit', flexShrink: 0 }}
          >
            <Logo />
          </Box>

          <Stack
            component="nav"
            aria-label="Main"
            direction="row"
            spacing={0.5}
            sx={{
              display: { xs: 'none', md: 'flex' },
              flex: 1,
              justifyContent: 'center',
            }}
          >
            {links.map((link) => (
              <Button
                key={link.href}
                href={link.href}
                color="inherit"
                size="small"
                sx={{
                  color: 'text.secondary',
                  '&:hover': { color: 'text.primary' },
                }}
              >
                {link.label}
              </Button>
            ))}
          </Stack>

          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Button
              color="inherit"
              onClick={onStart}
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                color: 'text.primary',
              }}
            >
              Log in
            </Button>
            <Button variant="contained" onClick={onStart}>
              Start free
            </Button>
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  )
}
