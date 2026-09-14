import { useState } from 'react'
import { Box } from '@mui/material'
import { Outlet } from 'react-router-dom'
import { DashboardHeader } from './DashboardHeader'
import { DashboardSidebar } from './DashboardSidebar'

/**
 * Shared frame for authenticated workspace pages: a navigation rail on
 * desktop, a compact app bar plus drawer on mobile, and a content area that
 * scrolls on its own.
 */
export function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <Box
      sx={{
        height: '100dvh',
        display: 'flex',
        backgroundImage:
          'radial-gradient(60% 45% at 90% 0%, rgba(130, 80, 223, 0.1), transparent 70%), radial-gradient(50% 50% at 0% 30%, rgba(9, 105, 218, 0.08), transparent 70%)',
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
