import { useEffect, useState } from 'react'
import { Box } from '@mui/material'
import { Outlet } from 'react-router-dom'
import { prefetchUsage } from '../../lib/usage-stats'
import { workspaceWash } from '../../theme'
import { DashboardHeader } from './DashboardHeader'
import { DashboardSidebar } from './DashboardSidebar'

/**
 * Shared frame for authenticated workspace pages: a navigation rail on
 * desktop, a compact app bar plus drawer on mobile, and a content area that
 * scrolls on its own.
 */
export function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)

  // The Usage page is one click away and costs a round trip, so its cache is
  // warmed when the workspace mounts: the page then opens with numbers instead
  // of placeholder dashes.
  useEffect(() => {
    prefetchUsage('30d')
  }, [])

  return (
    <Box
      sx={{
        height: '100dvh',
        display: 'flex',
        backgroundImage: (theme) => workspaceWash(theme.palette.mode),
      }}
    >
      <DashboardSidebar
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <DashboardHeader onOpenNav={() => setMobileOpen(true)} />
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
            overscrollBehavior: 'contain',
          }}
        >
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}
