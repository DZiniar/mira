import type { ReactNode } from 'react'
import { Box, Stack, Typography, type SxProps, type Theme } from '@mui/material'

export type PageHeaderProps = {
  /** Small label above the title, such as "Account". */
  overline?: string
  title: string
  /** One line under the title. Empty when the title is enough. */
  description?: string
  /** Page-level actions, aligned with the title on wide screens. */
  actions?: ReactNode
  sx?: SxProps<Theme>
}

/**
 * Page masthead: overline, h1, one optional line of context and the actions.
 * Every page uses the same rhythm, so the content edge does not move between
 * sections.
 */
export function PageHeader({
  overline,
  title,
  description,
  actions,
  sx,
}: PageHeaderProps) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={2}
      sx={[
        {
          alignItems: { xs: 'flex-start', sm: 'flex-end' },
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          mb: { xs: 3, md: 4 },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box sx={{ minWidth: 0 }}>
        {overline && (
          <Typography variant="overline" sx={{ color: 'text.secondary' }}>
            {overline}
          </Typography>
        )}
        <Typography variant="h3" component="h1" sx={{ mt: 0.5, mb: description ? 1 : 0 }}>
          {title}
        </Typography>
        {description && (
          <Typography
            variant="body2"
            component="p"
            sx={{ color: 'text.secondary', maxWidth: 520 }}
          >
            {description}
          </Typography>
        )}
      </Box>

      {actions && <Box sx={{ flexShrink: 0 }}>{actions}</Box>}
    </Stack>
  )
}
