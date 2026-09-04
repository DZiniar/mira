import { Box, Button } from '@mui/material'
import { ForumOutlined, SettingsOutlined } from '@mui/icons-material'
import { Link as RouterLink, useLocation } from 'react-router-dom'

const items = [
  { label: 'Chat', to: '/dashboard', icon: <ForumOutlined fontSize="small" />, end: true },
  {
    label: 'Settings',
    to: '/dashboard/settings',
    icon: <SettingsOutlined fontSize="small" />,
    end: false,
  },
]

/**
 * Workspace navigation. Labels collapse to icons on small screens, so every
 * item keeps an explicit accessible name and a 44 px touch target.
 */
export function DashboardNav() {
  const { pathname } = useLocation()

  return (
    <Box
      component="nav"
      aria-label="Workspace"
      sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
    >
      {items.map((item) => {
        const active = item.end
          ? pathname === item.to
          : pathname.startsWith(item.to)

        return (
          <Button
            key={item.to}
            component={RouterLink}
            to={item.to}
            color="inherit"
            aria-label={item.label}
            aria-current={active ? 'page' : undefined}
            startIcon={item.icon}
            sx={{
              minHeight: 44,
              px: { xs: 1, sm: 2 },
              py: 1,
              fontWeight: active ? 600 : 500,
              color: active ? 'text.primary' : 'text.secondary',
              backgroundColor: active ? 'rgba(30, 91, 69, 0.08)' : 'transparent',
              '&:hover': {
                color: 'text.primary',
                backgroundColor: active
                  ? 'rgba(30, 91, 69, 0.12)'
                  : 'rgba(33, 29, 23, 0.05)',
              },
              '& .MuiButton-startIcon': { mr: { xs: 0, sm: 1 } },
            }}
          >
            <Box
              component="span"
              sx={{ display: { xs: 'none', sm: 'inline' } }}
            >
              {item.label}
            </Box>
          </Button>
        )
      })}
    </Box>
  )
}
