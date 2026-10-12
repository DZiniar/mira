import type { ReactElement } from 'react'
import { Chip, type SxProps, type Theme } from '@mui/material'

export type ToolChipProps = {
  icon: ReactElement
  label: string
  sx?: SxProps<Theme>
}

/** A tool an agent may call. Same size and tint on the card and in settings. */
export function ToolChip({ icon, label, sx }: ToolChipProps) {
  return (
    <Chip
      size="small"
      icon={icon}
      label={label}
      sx={[
        {
          height: 24,
          fontSize: '0.6875rem',
          backgroundColor: 'action.hover',
          color: 'text.secondary',
          '& .MuiChip-icon': { color: 'text.secondary', fontSize: 14 },
          '& .MuiChip-label': { px: 0.75 },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  )
}
