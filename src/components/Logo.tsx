import { Box } from '@mui/material'

type LogoProps = {
  fontSize?: string
}

export function Logo({ fontSize = '1.5rem' }: LogoProps) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'baseline',
        gap: '3px',
        fontSize,
        fontWeight: 600,
        lineHeight: 1,
        letterSpacing: '-0.045em',
        color: 'text.primary',
      }}
    >
      mira
      <Box
        component="span"
        aria-hidden="true"
        sx={{
          width: '0.24em',
          height: '0.24em',
          borderRadius: '50%',
          backgroundColor: 'secondary.main',
        }}
      />
    </Box>
  )
}
