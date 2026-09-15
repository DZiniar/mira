import { AppBar, Box, Chip, IconButton, Toolbar } from '@mui/material'
import { MenuRounded } from '@mui/icons-material'
import { alpha } from '@mui/material/styles'
import { Link as RouterLink } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { Logo } from '../Logo'
import { ColorModeToggle } from '../ColorModeToggle'

type DashboardHeaderProps = {
  onOpenNav: () => void
}

/**
 * Compact app bar for small screens. Navigation and account actions live in
 * the drawer, so the bar only carries the menu toggle, brand and demo badge.
 */
export function DashboardHeader({ onOpenNav }: DashboardHeaderProps) {
  const { isDemo } = useAuth()

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        display: { xs: 'block', md: 'none' },
        backgroundColor: (theme) =>
          alpha(theme.palette.background.default, 0.82),
        backdropFilter: 'blur(14px)',
        borderBottom: '1px solid',
        borderColor: 'divider',
        color: 'text.primary',
      }}
    >
      <Toolbar
        disableGutters
        sx={{ minHeight: 64, gap: 1.5, px: { xs: 2, sm: 3 } }}
      >
        <IconButton
          edge="start"
          onClick={onOpenNav}
          aria-label="Open navigation"
          sx={{ ml: -1 }}
        >
          <MenuRounded />
        </IconButton>
        <Box
          component={RouterLink}
          to="/dashboard"
          aria-label="Mira — dashboard"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            minHeight: 44,
            textDecoration: 'none',
            color: 'inherit',
          }}
        >
          <Logo fontSize="1.375rem" />
        </Box>
        <Box sx={{ flex: 1 }} />
        <ColorModeToggle size="small" />
        {isDemo && <Chip label="Demo" size="small" color="secondary" />}
      </Toolbar>
    </AppBar>
  )
}
