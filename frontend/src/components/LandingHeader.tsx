import { useState } from 'react'
import {
  Avatar,
  Box,
  Button,
  Chip,
  Container,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material'
import { MenuRounded } from '@mui/icons-material'
import { Logo } from './Logo'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { radii } from '../theme'
import { GlassBar } from './common/GlassBar'
import { ColorModeToggle } from './ColorModeToggle'

const links = [
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'FAQ', href: '#faq' },
]

export function LandingHeader() {
  const navigate = useNavigate()
  const { session, isDemo, isPending, signOut } = useAuth()
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [sectionsAnchor, setSectionsAnchor] = useState<HTMLElement | null>(null)

  const closeMenu = () => setMenuAnchor(null)
  const initial = session?.user.name.trim().charAt(0).toUpperCase() || '?'

  return (
    <GlassBar>
      <Container maxWidth="lg">
        <Toolbar
          disableGutters
          sx={{
            minHeight: { xs: 64, md: 72 },
            gap: { xs: 2, md: 4 },
            justifyContent: 'space-between',
          }}
        >
          <Box
            component="a"
            href="#top"
            aria-label="Mira — back to top"
            sx={{
              textDecoration: 'none',
              color: 'inherit',
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'center',
              minHeight: 48,
            }}
          >
            <Logo />
          </Box>

          <Stack
            component="nav"
            aria-label="Main"
            direction="row"
            spacing={1}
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
                sx={{
                  color: 'text.secondary',
                  '&:hover': { color: 'text.primary' },
                }}
              >
                {link.label}
              </Button>
            ))}
          </Stack>

          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <IconButton
              onClick={(event) => setSectionsAnchor(event.currentTarget)}
              aria-label="Open sections"
              aria-haspopup="menu"
              aria-expanded={Boolean(sectionsAnchor)}
              sx={{ display: { xs: 'inline-flex', md: 'none' } }}
            >
              <MenuRounded />
            </IconButton>
            <Menu
              anchorEl={sectionsAnchor}
              open={Boolean(sectionsAnchor)}
              onClose={() => setSectionsAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
              transformOrigin={{ vertical: 'top', horizontal: 'left' }}
              slotProps={{
                paper: {
                  sx: { mt: 1, minWidth: 200, borderRadius: `${radii.control}px`, p: 1 },
                },
              }}
            >
              {links.map((link) => (
                <MenuItem
                  key={link.href}
                  component="a"
                  href={link.href}
                  onClick={() => setSectionsAnchor(null)}
                >
                  {link.label}
                </MenuItem>
              ))}
            </Menu>
            <ColorModeToggle />
            {isPending ? null : session ? (
              <>
                {isDemo && (
                  <Chip
                    label="Demo"
                    size="small"
                    color="secondary"
                    sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
                  />
                )}
                <IconButton
                  onClick={(event) => setMenuAnchor(event.currentTarget)}
                  aria-label="Account menu"
                  aria-haspopup="menu"
                  aria-expanded={Boolean(menuAnchor)}
                  sx={{ p: 0.5 }}
                >
                  <Avatar
                    sx={{
                      width: 40,
                      height: 40,
                      bgcolor: 'primary.main',
                      color: 'primary.contrastText',
                      fontWeight: 600,
                    }}
                  >
                    {initial}
                  </Avatar>
                </IconButton>
                <Menu
                  anchorEl={menuAnchor}
                  open={Boolean(menuAnchor)}
                  onClose={closeMenu}
                  anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                  transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                  slotProps={{
                    paper: {
                      sx: { mt: 1, minWidth: 220, borderRadius: `${radii.control}px`, p: 1 },
                    },
                  }}
                >
                  <Box sx={{ px: 2, py: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {session.user.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {isDemo ? 'Demo session' : session.user.email}
                    </Typography>
                  </Box>
                  <MenuItem
                    onClick={() => {
                      closeMenu()
                      navigate('/dashboard')
                    }}
                  >
                    Open dashboard
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      closeMenu()
                      void signOut()
                    }}
                  >
                    Sign out
                  </MenuItem>
                </Menu>
              </>
            ) : (
              <>
                <Button
                  color="inherit"
                  onClick={() => navigate('/login')}
                  sx={{
                    display: { xs: 'none', sm: 'inline-flex' },
                    color: 'text.primary',
                  }}
                >
                  Log in
                </Button>
                <Button variant="contained" onClick={() => navigate('/signup')}>
                  Get started
                </Button>
              </>
            )}
          </Stack>
        </Toolbar>
      </Container>
    </GlassBar>
  )
}
