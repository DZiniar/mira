import { useState } from 'react'
import {
  Avatar,
  Box,
  Chip,
  Divider,
  Drawer,
  ListItemButton,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material'
import { ExpandMoreRounded } from '@mui/icons-material'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { radii } from '../../theme'
import { Logo } from '../Logo'
import { DashboardNav } from './DashboardNav'

type DashboardSidebarProps = {
  mobileOpen: boolean
  onMobileClose: () => void
}

/**
 * Workspace sidebar: brand, navigation and the account block. A sticky rail
 * sits beside the content on desktop; the same panel slides in as a modal
 * drawer on small screens.
 */
export function DashboardSidebar({
  mobileOpen,
  onMobileClose,
}: DashboardSidebarProps) {
  return (
    <>
      <Box
        component="aside"
        sx={{
          display: { xs: 'none', md: 'block' },
          width: 264,
          flexShrink: 0,
          alignSelf: 'flex-start',
          position: 'sticky',
          top: 0,
          height: '100dvh',
          borderInlineEnd: '1px solid',
          borderColor: 'divider',
          backgroundColor: 'rgba(247, 242, 232, 0.82)',
          backdropFilter: 'blur(14px)',
        }}
      >
        <SidebarPanel onNavigate={() => undefined} />
      </Box>

      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onMobileClose}
        ModalProps={{ keepMounted: true }}
        sx={{ display: { xs: 'block', md: 'none' } }}
        slotProps={{
          paper: {
            sx: {
              width: 280,
              backgroundColor: 'background.default',
              backgroundImage: 'none',
            },
          },
        }}
      >
        <SidebarPanel onNavigate={onMobileClose} />
      </Drawer>
    </>
  )
}

function SidebarPanel({ onNavigate }: { onNavigate: () => void }) {
  return (
    <Stack
      sx={{
        height: '100%',
        minHeight: 0,
        px: 2,
        py: 2,
        overflowY: 'auto',
        overscrollBehavior: 'contain',
      }}
    >
      <Box
        sx={{
          px: 1,
          minHeight: 48,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <Box
          component={RouterLink}
          to="/dashboard"
          aria-label="Mira — dashboard"
          onClick={onNavigate}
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
      </Box>

      {/*
        Only the navigation column scrolls. The account block stays pinned
        above the bottom edge, so sign-out never scrolls out of reach on a
        short viewport.
      */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          mt: 3,
          mb: 2,
          overflowY: 'auto',
          overscrollBehavior: 'contain',
        }}
      >
        <Typography
          variant="overline"
          component="p"
          sx={{ px: 1, mb: 1, color: 'text.secondary' }}
        >
          Workspace
        </Typography>
        <DashboardNav onNavigate={onNavigate} />
      </Box>

      <Divider sx={{ mb: 1.5, flexShrink: 0 }} />
      <Box sx={{ flexShrink: 0 }}>
        <AccountBlock onNavigate={onNavigate} />
      </Box>
    </Stack>
  )
}

function AccountBlock({ onNavigate }: { onNavigate: () => void }) {
  const navigate = useNavigate()
  const { session, isDemo, signOut } = useAuth()
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)

  const closeMenu = () => setMenuAnchor(null)
  const initial = session?.user.name.trim().charAt(0).toUpperCase() || '?'

  return (
    <>
      <ListItemButton
        onClick={(event) => setMenuAnchor(event.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={Boolean(menuAnchor)}
        aria-label="Account menu"
        sx={{
          borderRadius: `${radii.control}px`,
          px: 1,
          py: 1,
          gap: 1.5,
          alignItems: 'center',
          '&:hover': { backgroundColor: 'rgba(33, 29, 23, 0.05)' },
        }}
      >
        <Avatar
          sx={{
            width: 40,
            height: 40,
            flexShrink: 0,
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            fontWeight: 600,
          }}
        >
          {initial}
        </Avatar>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
            {session?.user.name}
          </Typography>
          <Typography
            variant="caption"
            noWrap
            component="p"
            sx={{ color: 'text.secondary' }}
          >
            {isDemo ? 'Demo session' : session?.user.email}
          </Typography>
        </Box>
        <ExpandMoreRounded fontSize="small" sx={{ color: 'text.secondary' }} />
      </ListItemButton>

      {isDemo && (
        <Chip
          label="Demo"
          size="small"
          color="secondary"
          sx={{ alignSelf: 'flex-start', marginInlineStart: 1, mt: 1 }}
        />
      )}

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={closeMenu}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: {
              minWidth: 220,
              borderRadius: `${radii.control}px`,
              p: 1,
            },
          },
        }}
      >
        <MenuItem
          component={RouterLink}
          to="/dashboard/settings"
          onClick={() => {
            closeMenu()
            onNavigate()
          }}
        >
          Settings
        </MenuItem>
        <MenuItem
          component={RouterLink}
          to="/"
          onClick={() => {
            closeMenu()
            onNavigate()
          }}
        >
          Back to site
        </MenuItem>
        <MenuItem
          onClick={() => {
            closeMenu()
            onNavigate()
            void signOut().then(() => navigate('/', { replace: true }))
          }}
        >
          Sign out
        </MenuItem>
      </Menu>
    </>
  )
}
