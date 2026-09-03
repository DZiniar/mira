import { Box, Typography } from '@mui/material'

type SectionHeadingProps = {
  eyebrow: string
  title: string
  description?: string
  maxWidth?: number
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  maxWidth = 720,
}: SectionHeadingProps) {
  return (
    <Box sx={{ maxWidth, mb: { xs: 5, md: 6 } }}>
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
