import { Box, Typography } from '@mui/material'

type SectionHeadingProps = {
  eyebrow: string
  title: string
  description?: string
  maxWidth?: number
  /** Pin the heading under the header while the section content scrolls (md+). */
  sticky?: boolean
}

/** Header height (72) + 24 px breathing room. */
export const stickyTop = 96

export function SectionHeading({
  eyebrow,
  title,
  description,
  maxWidth = 720,
  sticky = false,
}: SectionHeadingProps) {
  return (
    <Box
      sx={{
        maxWidth,
        mb: sticky ? 0 : { xs: 4, md: 5 },
        ...(sticky && {
          position: { md: 'sticky' },
          top: { md: `${stickyTop}px` },
          alignSelf: 'start',
          zIndex: 1,
        }),
      }}
    >
      <Typography
        variant="overline"
        component="p"
        sx={{ color: 'secondary.main', mb: 1.5 }}
      >
        {eyebrow}
      </Typography>
      <Typography variant="h2" component="h2" sx={{ textWrap: 'balance' }}>
        {title}
      </Typography>
      {description && (
        <Typography
          variant="body1"
          sx={{
            mt: 3,
            color: 'text.secondary',
            maxWidth: 560,
            textWrap: 'pretty',
          }}
        >
          {description}
        </Typography>
      )}
    </Box>
  )
}
