import type { ReactNode } from 'react'
import { Box, Container, Paper, Stack, Typography } from '@mui/material'
import type { Theme } from '@mui/material/styles'
import { accentAlpha, cardShadow, radii } from '../../theme'

const cardSx = {
  p: { xs: 3, md: 4 },
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: `${radii.surface}px`,
  backgroundColor: 'background.paper',
  boxShadow: (theme: Theme) => cardShadow(theme.palette.mode),
} as const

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
      <Box
        sx={{
          mb: { xs: 3, md: 4 },
          display: 'flex',
          gap: 2,
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          flexShrink: 0,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="overline" sx={{ color: 'text.secondary' }}>
            {overline}
          </Typography>
          <Typography variant="h3" component="h1" sx={{ mt: 0.5, mb: 1 }}>
            {title}
          </Typography>
          <Typography
            variant="body2"
            component="p"
            sx={{ color: 'text.secondary', maxWidth: 520 }}
          >
            {description}
          </Typography>
        </Box>

        {actions && <Box sx={{ flexShrink: 0, pt: { xs: 0.5, md: 1 } }}>{actions}</Box>}
      </Box>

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
    <Paper elevation={0} sx={cardSx}>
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
        <Typography
          variant="h3"
          component="h2"
          sx={{ fontSize: '1.125rem' }}
        >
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
    </Paper>
  )
}
