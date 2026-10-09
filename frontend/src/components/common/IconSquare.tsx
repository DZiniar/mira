import type { ReactNode } from 'react'
import { Box, type SxProps, type Theme } from '@mui/material'
import type { Theme as MuiTheme } from '@mui/material/styles'
import { accentAlpha, radii } from '../../theme'

export type IconSquareProps = {
  children: ReactNode
  /** Square edge in pixels; 36 or 40 on cards, 32 for inline rows. */
  size?: number
  /** Accent tint for a lead icon, plain grey for a supporting one. */
  tone?: 'accent' | 'plain'
  sx?: SxProps<Theme>
}

/**
 * The small tinted square that carries an icon next to a title or stat. One
 * size and one radius, so icon tiles line up across pages.
 */
export function IconSquare({
  children,
  size = 40,
  tone = 'accent',
  sx,
}: IconSquareProps) {
  return (
    <Box
      aria-hidden="true"
      sx={[
        {
          width: size,
          height: size,
          flexShrink: 0,
          display: 'grid',
          placeItems: 'center',
          borderRadius: `${radii.control}px`,
          backgroundColor:
            tone === 'accent'
              ? (theme: MuiTheme) => accentAlpha(theme.palette.mode, 0.1)
              : 'action.hover',
          color: tone === 'accent' ? 'primary.main' : 'text.secondary',
          '& svg': { fontSize: Math.round(size / 2) },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  )
}
