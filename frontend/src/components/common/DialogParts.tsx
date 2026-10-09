import type { ReactNode } from 'react'
import {
  Box,
  DialogActions,
  DialogTitle,
  IconButton,
  type DialogActionsProps,
} from '@mui/material'
import { CloseRounded } from '@mui/icons-material'

export type DialogHeaderProps = {
  title: ReactNode
  /** Passing a handler adds the close button in the top-right corner. */
  onClose?: () => void
  closeDisabled?: boolean
  id?: string
}

/**
 * Dialog title with the same close affordance everywhere. The title fills the
 * row, so the button keeps its tap target even for a long heading.
 */
export function DialogHeader({
  title,
  onClose,
  closeDisabled = false,
  id,
}: DialogHeaderProps) {
  return (
    <DialogTitle
      id={id}
      sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 1 }}
    >
      <Box component="span" sx={{ flex: 1 }}>
        {title}
      </Box>
      {onClose && (
        <IconButton
          aria-label="Close"
          onClick={onClose}
          disabled={closeDisabled}
        >
          <CloseRounded />
        </IconButton>
      )}
    </DialogTitle>
  )
}

/**
 * Dialog footer with the padding already set by the theme. Pages only add the
 * gap they need between buttons.
 */
export function DialogFooter({ sx, ...props }: DialogActionsProps) {
  return <DialogActions sx={[{ gap: 1 }, ...(Array.isArray(sx) ? sx : [sx])]} {...props} />
}
