import type { ReactNode } from 'react'
import { Box, Button, Container, Stack, Typography } from '@mui/material'
import { ArrowBackRounded } from '@mui/icons-material'
import { Link as RouterLink } from 'react-router-dom'
import { Logo } from '../../components/Logo'
import { radii } from '../../theme'

type AuthPageLayoutProps = {
  title: string
  description: string
  children: ReactNode
}

export function AuthPageLayout({
  title,
  description,
  children,
}: AuthPageLayoutProps) {
  return (
    <Box
      sx={{
        height: '100vh',
        '@supports (height: 100dvh)': { height: '100dvh' },
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        backgroundImage:
          'radial-gradient(60% 55% at 88% 0%, rgba(130, 80, 223, 0.12), transparent 70%), radial-gradient(50% 50% at 0% 25%, rgba(9, 105, 218, 0.09), transparent 70%)',
      }}
    >
      <Container maxWidth="lg" sx={{ flexShrink: 0 }}>
        <Stack
          direction="row"
          spacing={2}
          sx={{
            alignItems: 'center',
            justifyContent: 'space-between',
            height: { xs: 64, md: 72 },
          }}
        >
          <Box
            component={RouterLink}
            to="/"
            aria-label="Mira — back to home"
            sx={{ textDecoration: 'none', color: 'inherit' }}
          >
            <Logo />
          </Box>
          <Button
            component={RouterLink}
            to="/"
            color="inherit"
            size="small"
            startIcon={<ArrowBackRounded />}
            sx={{ color: 'text.secondary' }}
          >
            Back home
          </Button>
        </Stack>
      </Container>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          px: { xs: 3, sm: 4 },
          py: { xs: 2, md: 3 },
          // The card fits the viewport on normal screens; on very short ones
          // the area scrolls. The card is centred with auto margins rather
          // than flex centring, so its top edge stays reachable when it
          // overflows.
          overflowY: 'auto',
          scrollbarWidth: 'thin',
        }}
      >
        <Box
          sx={{
            width: '100%',
            maxWidth: 440,
            m: 'auto',
            p: { xs: 3, md: 4 },
            backgroundColor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: `${radii.surface}px`,
            boxShadow:
              '0 1px 2px rgba(31, 35, 40, 0.04), 0 32px 80px -40px rgba(31, 35, 40, 0.28)',
          }}
        >
          <Typography variant="h3" component="h1" sx={{ mb: 1 }}>
            {title}
          </Typography>
          <Typography
            variant="body2"
            component="p"
            sx={{ color: 'text.secondary', mb: 3 }}
          >
            {description}
          </Typography>
          {children}
        </Box>
      </Box>

      <Box
        component="footer"
        sx={{ flexShrink: 0, pb: { xs: 2, md: 3 }, textAlign: 'center' }}
      >
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          © 2026 Mira · demo project
        </Typography>
      </Box>
    </Box>
  )
}
