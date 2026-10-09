import { AppBar, type AppBarProps } from '@mui/material'
import { alpha, type Theme } from '@mui/material/styles'

export type GlassBarProps = AppBarProps

/**
 * The translucent bar shared by the landing page, the workspace and the shared
 * chat: same tint, blur, hairline and text colour, so the chrome does not
 * change when a visitor moves between those screens.
 */
const glassBarSx = {
  backgroundColor: (theme: Theme) =>
    alpha(theme.palette.background.default, 0.82),
  backdropFilter: 'blur(14px)',
  borderBottom: '1px solid',
  borderColor: 'divider',
  color: 'text.primary',
} as const

export function GlassBar({ sx, ...props }: GlassBarProps) {
  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={[glassBarSx, ...(Array.isArray(sx) ? sx : [sx])]}
      {...props}
    />
  )
}
