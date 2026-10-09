import { Avatar, type AvatarProps } from '@mui/material'

export type AvatarSquareProps = AvatarProps

/**
 * The 32 px initial avatar used in the sidebar account row and on cards.
 * Fill and text colour come from the primary role.
 */
export function AvatarSquare(props: AvatarSquareProps) {
  return (
    <Avatar
      {...props}
      sx={[
        {
          width: 32,
          height: 32,
          flexShrink: 0,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          typography: 'caption',
          fontWeight: 600,
        },
        ...(Array.isArray(props.sx) ? props.sx : [props.sx]),
      ]}
    />
  )
}
