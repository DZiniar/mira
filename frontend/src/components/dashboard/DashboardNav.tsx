import { Fragment } from 'react'
import {
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
} from '@mui/material'
import {
  BarChartOutlined,
  DescriptionOutlined,
  FolderOutlined,
  ForumOutlined,
  InsightsOutlined,
  SettingsOutlined,
  SmartToyOutlined,
} from '@mui/icons-material'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import { radii } from '../../theme'
import { RecentChatList } from './RecentChatList'

function buildGroups() {
  return [
    {
      label: 'Workspace',
      items: [
        {
          label: 'Chat',
          to: '/dashboard',
          icon: <ForumOutlined fontSize="small" />,
          end: true,
        },
      ],
    },
    {
      label: 'Documents',
      items: [
        {
          label: 'Projects',
          to: '/dashboard/documents/projects',
          icon: <FolderOutlined fontSize="small" />,
          end: true,
        },
        {
          label: 'Marketplace',
          to: '/dashboard/documents/agents',
          icon: <SmartToyOutlined fontSize="small" />,
          end: true,
        },
        {
          label: 'Documents',
          to: '/dashboard/documents',
          icon: <DescriptionOutlined fontSize="small" />,
          end: true,
        },
      ],
    },
    {
      label: 'Account',
      items: [
        {
          label: 'Usage',
          to: '/dashboard/usage',
          icon: <BarChartOutlined fontSize="small" />,
          end: true,
        },
        {
          label: 'Settings',
          to: '/dashboard/settings',
          icon: <SettingsOutlined fontSize="small" />,
          end: true,
        },
      ],
    },
    // Analytics is workspace-wide, so it lives in its own Admin group rather
    // than in the personal Account group. Every signed-in account can open it.
    {
      label: 'Admin',
      items: [
        {
          label: 'Analytics',
          to: '/dashboard/admin/analytics',
          icon: <InsightsOutlined fontSize="small" />,
          end: false,
        },
      ],
    },
  ]
}

type DashboardNavProps = {
  /** Called after a destination is picked, e.g. to close the mobile drawer. */
  onNavigate?: () => void
}

/**
 * Vertical workspace navigation shown in the sidebar. Rows are kept compact
 * but every row still keeps a 44 px touch target and exposes its current page
 * through `aria-current`. Rows are grouped under a short overline label.
 */
export function DashboardNav({ onNavigate }: DashboardNavProps) {
  const { pathname } = useLocation()
  const groups = buildGroups()

  return (
    <List
      component="nav"
      aria-label="Workspace"
      disablePadding
      sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}
    >
      {groups.map((group, groupIndex) => (
        <Fragment key={group.label}>
          <ListSubheader
            component="div"
            disableSticky
            sx={{
              px: 1,
              py: 0,
              mt: groupIndex === 0 ? 0 : 1.5,
              mb: 0.5,
              lineHeight: 1.4,
              fontSize: '0.6875rem',
              letterSpacing: '0.12em',
              typography: 'overline',
              backgroundColor: 'transparent',
              color: 'text.secondary',
            }}
          >
            {group.label}
          </ListSubheader>

          {group.items.map((item) => {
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
                  py: 0.25,
                  borderRadius: `${radii.control}px`,
                  color: active ? 'text.primary' : 'text.secondary',
                  transition: 'background-color 160ms ease, color 160ms ease',
                  '&:hover': {
                    color: 'text.primary',
                    backgroundColor: 'action.hover',
                  },
                  '&.Mui-selected': {
                    color: 'text.primary',
                    backgroundColor: 'action.selected',
                  },
                  '&.Mui-selected:hover': {
                    backgroundColor: 'action.focus',
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 28,
                    justifyContent: 'flex-start',
                    color: 'inherit',
                    '& svg': { fontSize: 18 },
                  }}
                >
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  slotProps={{
                    primary: {
                      sx: {
                        fontSize: '0.875rem',
                        fontWeight: active ? 600 : 500,
                      },
                    },
                  }}
                />
              </ListItemButton>
            )
          })}

          {group.label === 'Workspace' && (
            <RecentChatList onNavigate={onNavigate ?? (() => undefined)} />
          )}
        </Fragment>
      ))}
    </List>
  )
}
