import { ListItemButton, type ListItemButtonProps } from '@mui/material'
import { durations } from '../../lib/motion'
import { radii } from '../../theme'

export type NavRowProps = ListItemButtonProps & {
  /** Set by RouterLink when the row is a link. */
  to?: string
}

/**
 * One navigation row: sidebar links, recent conversations and project rows.
 * The height, radius, selected fill and hover colour come from here, so the
 * three navigation surfaces behave the same.
 */
export function NavRow({ sx, ...props }: NavRowProps) {
  return (
    <ListItemButton
      sx={[
        {
          minHeight: 44,
          px: 1,
          py: 0.25,
          borderRadius: `${radii.control}px`,
          transition: `background-color ${durations.hover}ms ease, color ${durations.hover}ms ease`,
          '&:hover': { backgroundColor: 'action.hover' },
          '&.Mui-selected': { backgroundColor: 'action.selected' },
          '&.Mui-selected:hover': { backgroundColor: 'action.focus' },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...props}
    />
  )
}
