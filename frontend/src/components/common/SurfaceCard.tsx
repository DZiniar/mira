import { forwardRef, type ReactNode } from 'react'
import { Paper, type PaperProps, type SxProps, type Theme } from '@mui/material'
import { durations } from '../../lib/motion'
import { cardShadow, popShadow, radii, textAlpha } from '../../theme'

export type SurfaceCardProps = Omit<PaperProps, 'elevation'> & {
  children?: ReactNode
  /** Lifts the card on hover and keyboard focus, for cards that link somewhere. */
  interactive?: boolean
  sx?: SxProps<Theme>
}

const surfaceSx = {
  p: { xs: 3, md: 4 },
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: `${radii.surface}px`,
  backgroundColor: 'background.paper',
  boxShadow: (theme: Theme) => cardShadow(theme.palette.mode),
} as const

const interactiveSx = {
  transition: `border-color ${durations.hover}ms ease, box-shadow ${durations.hover}ms ease, transform ${durations.hover}ms ease`,
  '&:hover, &:focus-within': {
    borderColor: (theme: Theme) => textAlpha(theme.palette.mode, 0.2),
    boxShadow: (theme: Theme) => popShadow(theme.palette.mode),
    transform: 'translateY(-2px)',
  },
  '@media (prefers-reduced-motion: reduce)': {
    '&:hover, &:focus-within': { transform: 'none' },
  },
} as const

/**
 * The one surface for content on a page. Every card uses the same border,
 * radius, background and theme-aware shadow; only padding and layout are
 * page-specific.
 */
export const SurfaceCard = forwardRef<HTMLDivElement, SurfaceCardProps>(
  function SurfaceCard({ children, interactive = false, sx, ...rest }, ref) {
    return (
      <Paper
        ref={ref}
        elevation={0}
        sx={[surfaceSx, interactive ? interactiveSx : false, ...(Array.isArray(sx) ? sx : [sx])]}
        {...rest}
      >
        {children}
      </Paper>
    )
  },
)
