import type { ReactNode } from 'react'
import {
  Chip,
  Skeleton,
  Stack,
  Typography,
  type SxProps,
  type Theme,
} from '@mui/material'
import { ArrowDownwardRounded, ArrowUpwardRounded } from '@mui/icons-material'
import { alpha } from '@mui/material/styles'
import { accentAlpha } from '../../theme'
import { IconSquare } from './IconSquare'
import { SurfaceCard } from './SurfaceCard'

export type StatCardProps = {
  icon: ReactNode
  label: string
  /** Null while the stat is loading. */
  value: string | null
  /** Null when there is no previous period to compare against. */
  delta: number | null
  /** Appended to the delta, such as "%" or " days". */
  deltaUnit: string
  /** False for metrics where going up is bad, such as spend. */
  positiveIsGood?: boolean
  sx?: SxProps<Theme>
}

/**
 * One KPI tile: icon and label on top, the number and its comparison below.
 * Usage and Analytics share it, so both pages read the same way.
 */
export function StatCard({
  icon,
  label,
  value,
  delta,
  deltaUnit,
  positiveIsGood = true,
  sx,
}: StatCardProps) {
  const up = (delta ?? 0) > 0
  const zero = delta === 0
  const good = positiveIsGood ? up : !up
  // A missing previous period is not growth; a zero change has no direction.
  const formattedDelta =
    delta === null ? 'New' : `${up ? '+' : ''}${delta}${deltaUnit}`
  const showArrow = delta !== null && delta !== 0

  return (
    <SurfaceCard sx={[{ p: { xs: 2.5, md: 3 } }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <IconSquare>{icon}</IconSquare>
          <Typography
            variant="caption"
            component="p"
            sx={{ color: 'text.secondary', fontWeight: 500 }}
          >
            {label}
          </Typography>
        </Stack>

        <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline' }}>
          {value === null ? (
            <Skeleton
              variant="text"
              width={64}
              sx={{ typography: 'metric' }}
            />
          ) : (
            <Typography variant="metric" component="p">
              {value}
            </Typography>
          )}
          {value === null ? (
            <Skeleton
              variant="rounded"
              width={52}
              height={24}
              sx={{ borderRadius: 999 }}
            />
          ) : (
            <Chip
              size="small"
              icon={
                showArrow ? (
                  up ? (
                    <ArrowUpwardRounded fontSize="small" />
                  ) : (
                    <ArrowDownwardRounded fontSize="small" />
                  )
                ) : undefined
              }
              label={formattedDelta}
              sx={{
                height: 24,
                '& .MuiChip-label': {
                  px: 0.75,
                  fontSize: '0.75rem',
                  fontWeight: 600,
                },
                '& .MuiChip-icon': { ml: 0.75, fontSize: 14 },
                backgroundColor:
                  delta === null || zero
                    ? 'action.hover'
                    : good
                      ? (theme: Theme) => accentAlpha(theme.palette.mode, 0.1)
                      : (theme: Theme) => alpha(theme.palette.error.main, 0.12),
                color:
                  delta === null || zero
                    ? 'text.secondary'
                    : good
                      ? 'primary.main'
                      : 'error.main',
              }}
            />
          )}
        </Stack>

        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
          vs. previous period
        </Typography>
      </Stack>
    </SurfaceCard>
  )
}
