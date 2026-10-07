import { Box, Container } from '@mui/material'
import {
  BoltOutlined,
  ChatBubbleOutlineRounded,
  DescriptionOutlined,
  PsychologyAltOutlined,
} from '@mui/icons-material'
import { durations } from '../lib/motion'
import { SectionHeading } from '../components/SectionHeading'
import { accentAlpha, popShadow, radii, textAlpha } from '../theme'

const features = [
  {
    icon: ChatBubbleOutlineRounded,
    title: 'Keeps the thread',
    body: 'Come back a day later and pick up where you left off. Mira remembers the context, the decisions and the open questions.',
  },
  {
    icon: PsychologyAltOutlined,
    title: 'Thinks with you',
    body: 'Not just answers: Mira asks the follow-up that matters, offers options and helps you choose between them.',
  },
  {
    icon: DescriptionOutlined,
    title: 'Reads what you bring',
    body: 'Notes, documents, spreadsheets — drop them in and Mira pulls out what matters without losing the detail.',
  },
  {
    icon: BoltOutlined,
    title: 'Gets to the point',
    body: 'Short when short is enough, thorough when it counts. No preamble, no filler, no restating your question.',
  },
]

export function Features() {
  return (
    <Box
      component="section"
      id="features"
      sx={{ py: { xs: 5, md: 8 }, scrollMarginTop: 88 }}
    >
      <Container maxWidth="lg">
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              md: 'minmax(0, 4fr) minmax(0, 8fr)',
            },
            columnGap: { md: 8 },
            rowGap: { xs: 4, md: 0 },
            alignItems: 'start',
          }}
        >
          <SectionHeading
            sticky
            eyebrow="Why Mira"
            title="Built for conversations that go somewhere."
            description="No prompt engineering. No blank page. Just a thread that keeps getting clearer."
          />

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
              gap: 3,
            }}
          >
            {features.map(({ icon: Icon, title, body }) => (
              <Box
                key={title}
                sx={{
                  p: { xs: 3, md: 4 },
                  borderRadius: `${radii.surface}px`,
                  border: '1px solid',
                  borderColor: 'divider',
                  backgroundColor: 'background.paper',
                  transition:
                    `border-color ${durations.hover}ms ease, box-shadow ${durations.hover}ms ease, transform ${durations.hover}ms ease`,
                  '&:hover': {
                    borderColor: (theme) => textAlpha(theme.palette.mode, 0.2),
                    boxShadow: (theme) => popShadow(theme.palette.mode),
                    transform: 'translateY(-2px)',
                  },
                }}
              >
                <Box
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: `${radii.control}px`,
                    backgroundColor: (theme) =>
                      accentAlpha(theme.palette.mode, 0.09),
                    color: 'primary.main',
                    display: 'grid',
                    placeItems: 'center',
                    mb: 2,
                  }}
                >
                  <Icon aria-hidden="true" />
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
                    textWrap: 'pretty',
                  }}
                >
                  {body}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      </Container>
    </Box>
  )
}
