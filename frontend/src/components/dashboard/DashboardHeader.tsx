import { useState } from 'react'
import {
  AppBar,
  Avatar,
  Box,
  Chip,
  Container,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { radii } from '../../theme'
import { Logo } from '../Logo'
import { DashboardNav } from './DashboardNav'

export function DashboardHeader() {
  const navigate = useNavigate()
  const { session, isDemo, signOut } = useAuth()
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)

  const closeMenu = () => setMenuAnchor(null)
  const initial = session?.user.name.trim().charAt(0).toUpperCase() || '?'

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
            minHeight: { xs: 64, md: 72 },
            gap: 2,
            justifyContent: 'space-between',
          }}
        >
          <Stack
            direction="row"
            spacing={{ xs: 1, sm: 2 }}
            sx={{ alignItems: 'center' }}
          >
            <Box
              component={RouterLink}
              to="/dashboard"
              aria-label="Mira — dashboard"
              sx={{
                textDecoration: 'none',
                color: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                minHeight: 48,
              }}
            >
              <Logo />
            </Box>
            <Box
              aria-hidden="true"
              sx={{
                display: { xs: 'none', sm: 'block' },
                width: '1px',
                height: 24,
                backgroundColor: 'divider',
              }}
            />
            <DashboardNav />
          </Stack>

          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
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
                  sx: {
                    mt: 1,
                    minWidth: 220,
                    borderRadius: `${radii.control}px`,
                    p: 1,
                  },
                },
              }}
            >
              <MenuItem disabled sx={{ opacity: '1 !important' }}>
                <Stack sx={{ py: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {session?.user.name}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ color: 'text.secondary' }}
                  >
                    {isDemo ? 'Demo session' : session?.user.email}
                  </Typography>
                </Stack>
              </MenuItem>
              <MenuItem
                component={RouterLink}
                to="/dashboard/settings"
                onClick={closeMenu}
              >
                Settings
              </MenuItem>
              <MenuItem
                component={RouterLink}
                to="/"
                onClick={closeMenu}
              >
                Back to site
              </MenuItem>
              <MenuItem
                onClick={() => {
                  closeMenu()
                  void signOut().then(() => navigate('/', { replace: true }))
                }}
              >
                Sign out
              </MenuItem>
            </Menu>
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  )
}
