import { useState } from 'react'
import {
  Avatar,
  Box,
  Divider,
  Drawer,
  ListItemButton,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { radii } from '../../theme'
import { ColorModeToggle } from '../ColorModeToggle'
import { Logo } from '../Logo'
import { DashboardNav } from './DashboardNav'

type DashboardSidebarProps = {
  mobileOpen: boolean
  onMobileClose: () => void
}

/**
 * Workspace sidebar: brand, navigation and the account block. A compact
 * sticky rail sits beside the content on desktop; the same panel slides in as
 * a modal drawer, one step wider, on small screens.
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
          width: 232,
          flexShrink: 0,
          alignSelf: 'flex-start',
          position: 'sticky',
          top: 0,
          height: '100dvh',
          borderInlineEnd: '1px solid',
          borderColor: 'divider',
          backgroundColor: 'background.paper',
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
              width: 264,
              backgroundColor: 'background.paper',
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
        px: 1.5,
        py: 1.5,
        overflowY: 'auto',
        overscrollBehavior: 'contain',
      }}
    >
      <Box
        sx={{
          px: 1,
          minHeight: 44,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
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
          <Logo fontSize="1.25rem" />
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
          mt: 2,
          mb: 1.5,
          overflowY: 'auto',
          overscrollBehavior: 'contain',
        }}
      >
        <DashboardNav onNavigate={onNavigate} />
      </Box>

      <Divider sx={{ mb: 1, flexShrink: 0 }} />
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
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pr: 0.5 }}>
        <ListItemButton
          onClick={(event) => setMenuAnchor(event.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={Boolean(menuAnchor)}
          aria-label="Account menu"
          sx={{
            flex: 1,
            minWidth: 0,
            borderRadius: `${radii.control}px`,
            px: 1,
            py: 0.5,
            gap: 1.25,
            alignItems: 'center',
            '&:hover': { backgroundColor: 'action.hover' },
          }}
        >
          <Avatar
            sx={{
              width: 32,
              height: 32,
              flexShrink: 0,
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              fontSize: '0.8125rem',
              fontWeight: 600,
            }}
          >
            {initial}
          </Avatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              variant="body2"
              noWrap
              sx={{ fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.35 }}
            >
              {session?.user.name}
            </Typography>
            <Typography
              variant="caption"
              noWrap
              component="p"
              sx={{ color: 'text.secondary', lineHeight: 1.35 }}
            >
              {isDemo ? 'Demo session' : session?.user.email}
            </Typography>
          </Box>
        </ListItemButton>

        <ColorModeToggle size="small" />
      </Box>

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
