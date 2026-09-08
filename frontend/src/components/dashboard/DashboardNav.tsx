import { List, ListItemButton, ListItemIcon, ListItemText } from '@mui/material'
import { ForumOutlined, InsightsOutlined, SettingsOutlined } from '@mui/icons-material'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import { radii } from '../../theme'

const items = [
  { label: 'Chat', to: '/dashboard', icon: <ForumOutlined fontSize="small" />, end: true },
  {
    label: 'Usage & Analytics',
    to: '/dashboard/usage',
    icon: <InsightsOutlined fontSize="small" />,
    end: false,
  },
  {
    label: 'Settings',
    to: '/dashboard/settings',
    icon: <SettingsOutlined fontSize="small" />,
    end: false,
  },
]

type DashboardNavProps = {
  /** Called after a destination is picked, e.g. to close the mobile drawer. */
  onNavigate?: () => void
}

/**
 * Vertical workspace navigation shown in the sidebar. Every row keeps a
 * 44 px touch target and exposes its current page through `aria-current`.
 */
export function DashboardNav({ onNavigate }: DashboardNavProps) {
  const { pathname } = useLocation()

  return (
    <List
      component="nav"
      aria-label="Workspace"
      disablePadding
      sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}
    >
      {items.map((item) => {
        const active = item.end
          ? pathname === item.to
          : pathname.startsWith(item.to)

        return (
          <ListItemButton
            key={item.to}
            component={RouterLink}
            to={item.to}
            selected={active}
            aria-current={active ? 'page' : undefined}
            onClick={onNavigate}
            sx={{
              minHeight: 44,
              px: 1,
              borderRadius: `${radii.control}px`,
              color: active ? 'text.primary' : 'text.secondary',
              '&:hover': {
                color: 'text.primary',
                backgroundColor: 'rgba(33, 29, 23, 0.05)',
              },
              '&.Mui-selected': {
                color: 'text.primary',
                backgroundColor: 'rgba(30, 91, 69, 0.08)',
              },
              '&.Mui-selected:hover': {
                backgroundColor: 'rgba(30, 91, 69, 0.12)',
              },
            }}
          >
            <ListItemIcon sx={{ minWidth: 40, color: 'inherit' }}>
              {item.icon}
            </ListItemIcon>
            <ListItemText
              primary={item.label}
              slotProps={{
                primary: {
                  sx: { fontSize: '0.9375rem', fontWeight: active ? 600 : 500 },
                },
              }}
            />
          </ListItemButton>
        )
      })}
    </List>
  )
}
