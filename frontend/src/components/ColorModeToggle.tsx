import { Box, IconButton, Tooltip } from '@mui/material'
import { useColorMode } from '../lib/color-mode-context'
import { runThemeTransition } from '../lib/theme-transition'

type ColorModeToggleProps = {
  size?: 'small' | 'medium'
}

const SUN_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315]
const MOON_PATH =
  'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'

/**
 * One-tap switch between light and dark. It always resolves to an explicit
 * choice, so a user who was following the system becomes the source of truth.
 *
 * The sun and the moon are two glyphs in the same slot: the outgoing one
 * rotates away and shrinks, the incoming one spins in, so the switch reads as
 * one motion rather than an instant icon swap.
 */
export function ColorModeToggle({ size = 'medium' }: ColorModeToggleProps) {
  const { mode, toggle } = useColorMode()
  const dark = mode === 'dark'
  const next = dark ? 'light' : 'dark'
  const glyph = size === 'small' ? 18 : 20

  const slotSx = {
    position: 'absolute',
    inset: 0,
    width: glyph,
    height: glyph,
    color: 'inherit',
    transformOrigin: 'center',
    transition:
      'transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
  } as const

  return (
    <Tooltip title={`Switch to ${next} mode`}>
      <IconButton
        size={size}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          runThemeTransition(toggle, {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          })
        }}
        aria-label={`Switch to ${next} mode`}
        sx={{
          flexShrink: 0,
          '&:hover .mira-sun-rays': { transform: 'rotate(45deg)' },
        }}
      >
        <Box
          component="span"
          sx={{
            position: 'relative',
            display: 'block',
            width: glyph,
            height: glyph,
          }}
        >
          <Box
            component="svg"
            viewBox="0 0 24 24"
            aria-hidden
            sx={{
              ...slotSx,
              transform: dark ? 'rotate(-90deg) scale(0.4)' : 'none',
              opacity: dark ? 0 : 1,
              transitionDelay: dark ? '0ms' : '64ms',
            }}
          >
            <Box
              component="g"
              className="mira-sun-rays"
              sx={{
                transformOrigin: '12px 12px',
                transition: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {SUN_ANGLES.map((angle) => (
                <line
                  key={angle}
                  x1="12"
                  y1="3"
                  x2="12"
                  y2="5.4"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  transform={`rotate(${angle} 12 12)`}
                />
              ))}
            </Box>
            <circle cx="12" cy="12" r="4.4" fill="currentColor" />
          </Box>

          <Box
            component="svg"
            viewBox="0 0 24 24"
            aria-hidden
            sx={{
              ...slotSx,
              transform: dark ? 'none' : 'rotate(90deg) scale(0.4)',
              opacity: dark ? 1 : 0,
              transitionDelay: dark ? '64ms' : '0ms',
            }}
          >
            <path
              d={MOON_PATH}
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="0.6"
              strokeLinejoin="round"
            />
          </Box>
        </Box>
      </IconButton>
    </Tooltip>
  )
}
