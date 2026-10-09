import type { ReactNode } from 'react'
import { Box, Container, Stack, Typography } from '@mui/material'
import type { Theme } from '@mui/material/styles'
import { PageHeader } from '../common/PageHeader'
import { SurfaceCard } from '../common/SurfaceCard'
import { accentAlpha, radii } from '../../theme'

type DocumentsShellProps = {
  title: string
  description: string
  /** Section label above the title. Defaults to the Documents section. */
  overline?: string
  /** Widens the content frame for pages built from multi-column cards. */
  maxWidth?: 'md' | 'lg'
  /** Page-level actions shown beside the title, e.g. a primary button. */
  actions?: ReactNode
  /**
   * Keeps the page on one screen and lets the children manage their own
   * scrolling. Use for dashboards with several panes.
   */
  fill?: boolean
  children?: ReactNode
}

/**
 * Shared frame for the Documents section. Keeps the overline, page title and
 * lead paragraph in the same rhythm as Settings and Usage & Analytics.
 */
export function DocumentsShell({
  title,
  description,
  overline = 'Documents',
  maxWidth = 'md',
  actions,
  fill = false,
  children,
}: DocumentsShellProps) {
  return (
    <Container
      maxWidth={maxWidth}
      component="main"
      sx={{
        flex: 1,
        py: { xs: 3, md: 4 },
        ...(fill
          ? {
              height: '100%',
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
            }
          : {}),
      }}
    >
      <PageHeader
        overline={overline}
        title={title}
        description={description}
        actions={actions}
        sx={{ flexShrink: 0 }}
      />

      {fill ? (
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {children}
        </Box>
      ) : (
        children
      )}
    </Container>
  )
}

type DocumentsEmptyStateProps = {
  icon: ReactNode
  title: string
  description: string
}

/**
 * Placeholder shown while the section has no data. The icon tile keeps the
 * 48 px size used by the landing cards.
 */
export function DocumentsEmptyState({
  icon,
  title,
  description,
}: DocumentsEmptyStateProps) {
  return (
    <SurfaceCard>
      <Stack
        spacing={1.5}
        sx={{ alignItems: 'center', textAlign: 'center', py: { xs: 4, md: 6 } }}
      >
        <Box
          aria-hidden
          sx={{
            width: 48,
            height: 48,
            display: 'grid',
            placeItems: 'center',
            borderRadius: `${radii.control}px`,
            backgroundColor: (theme: Theme) =>
              accentAlpha(theme.palette.mode, 0.08),
            color: 'primary.main',
          }}
        >
          {icon}
        </Box>
        <Typography variant="h4" component="h2">
          {title}
        </Typography>
        <Typography
          variant="body2"
          component="p"
          sx={{ color: 'text.secondary', maxWidth: 400 }}
        >
          {description}
        </Typography>
      </Stack>
    </SurfaceCard>
  )
}
