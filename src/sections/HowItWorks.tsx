import { Box, Container } from '@mui/material'
import { SectionHeading } from '../components/SectionHeading'

const steps = [
  {
    number: '01',
    title: 'Sign in',
    body: 'One click and you are in. No setup rituals, no onboarding maze.',
  },
  {
    number: '02',
    title: 'Bring a real question',
    body: 'Say it the way you would say it to a friend. Half-formed thoughts are welcome.',
  },
  {
    number: '03',
    title: 'Keep going',
    body: 'Refine, revisit, change direction. The thread stays with you, so the thinking compounds.',
  },
]

export function HowItWorks() {
  return (
    <Box
      component="section"
      id="how-it-works"
      sx={{
        py: { xs: 9, md: 13 },
        scrollMarginTop: 88,
        borderTop: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Container maxWidth="lg">
        <SectionHeading
          eyebrow="How it works"
          title="Three steps, then it is just talking."
          description="Mira is designed to get out of the way. The conversation is the interface."
        />

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
            gap: { xs: 5, md: 4 },
          }}
        >
          {steps.map(({ number, title, body }) => (
            <Box
              key={number}
              sx={{
                pt: 3,
                borderTop: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Box
                aria-hidden="true"
                sx={{
                  fontSize: '2.25rem',
                  fontWeight: 500,
                  lineHeight: 1,
                  letterSpacing: '-0.04em',
                  color: 'secondary.main',
                  mb: 2.5,
                }}
              >
                {number}
              </Box>
              <Box component="h3" sx={{ typography: 'h3', m: 0, mb: 1 }}>
                {title}
              </Box>
              <Box
                component="p"
                sx={{
                  m: 0,
                  typography: 'body2',
                  color: 'text.secondary',
                  maxWidth: 340,
                  textWrap: 'pretty',
                }}
              >
                {body}
              </Box>
            </Box>
          ))}
        </Box>
      </Container>
    </Box>
  )
}
