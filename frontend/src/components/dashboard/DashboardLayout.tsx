import { Box } from '@mui/material'
import { Outlet } from 'react-router-dom'
import { DashboardHeader } from './DashboardHeader'

/**
 * Shared frame for authenticated workspace pages: sticky header plus a
 * flexible content area that scrolls under it.
 */
export function DashboardLayout() {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundImage:
          'radial-gradient(60% 45% at 90% 0%, rgba(201, 104, 63, 0.1), transparent 70%), radial-gradient(50% 50% at 0% 30%, rgba(30, 91, 69, 0.08), transparent 70%)',
      }}
    >
      <DashboardHeader />
      <Outlet />
    </Box>
  )
}
