import { IconButton, Tooltip } from '@mui/material'
import { DarkModeRounded, LightModeRounded } from '@mui/icons-material'
import { useColorMode } from '../lib/color-mode-context'

type ColorModeToggleProps = {
  size?: 'small' | 'medium'
}

/**
 * One-tap switch between light and dark. It always resolves to an explicit
 * choice, so a user who was following the system becomes the source of truth.
 */
export function ColorModeToggle({ size = 'medium' }: ColorModeToggleProps) {
  const { mode, toggle } = useColorMode()
  const next = mode === 'dark' ? 'light' : 'dark'

  return (
    <Tooltip title={`Switch to ${next} mode`}>
      <IconButton
        size={size}
        onClick={toggle}
        aria-label={`Switch to ${next} mode`}
        sx={{ flexShrink: 0 }}
      >
        {mode === 'dark' ? (
          <LightModeRounded fontSize="small" />
        ) : (
          <DarkModeRounded fontSize="small" />
        )}
      </IconButton>
    </Tooltip>
  )
}
