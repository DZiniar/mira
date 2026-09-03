import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Container,
  Typography,
} from '@mui/material'
import { AddRounded } from '@mui/icons-material'
import { SectionHeading } from '../components/SectionHeading'

const faqs = [
  {
    question: 'Is Mira free?',
    answer:
      'Mira is free during the beta. No credit card, no trial countdown — just a conversation.',
  },
  {
    question: 'Do you train on my conversations?',
    answer:
      'No. Your conversations are private and are not used to train models. You can delete a thread at any time.',
  },
  {
    question: 'Can I upload files?',
    answer:
      'Yes — notes, documents and spreadsheets. Mira reads them and keeps the relevant parts in context for the rest of the conversation.',
  },
  {
    question: 'Do I need an account?',
    answer:
      'Yes. An account keeps your history in sync and keeps every conversation private to you.',
  },
  {
    question: 'What can I actually use it for?',
    answer:
      'Thinking through decisions, planning, writing, research, and untangling problems that do not have an obvious starting point.',
  },
]

export function Faq() {
  return (
    <Box
      component="section"
      id="faq"
      sx={{
        py: { xs: 9, md: 13 },
        scrollMarginTop: 88,
        borderTop: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Container maxWidth="lg">
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 4fr) minmax(0, 7fr)' },
            columnGap: { md: 8 },
            rowGap: { xs: 4, md: 0 },
            alignItems: 'start',
          }}
        >
          <Box sx={{ position: { md: 'sticky' }, top: { md: 112 } }}>
            <SectionHeading
              eyebrow="FAQ"
              title="The short version."
              description="Still curious? Start a conversation — the best way to understand Mira is to talk to her."
            />
          </Box>

          <Box>
            {faqs.map(({ question, answer }, index) => (
              <Accordion key={question}>
                <AccordionSummary
                  expandIcon={
                    <AddRounded
                      sx={{
                        transition: 'transform 200ms ease',
                        '.Mui-expanded &': { transform: 'rotate(45deg)' },
                      }}
                    />
                  }
                  aria-controls={`faq-panel-${index}`}
                  id={`faq-header-${index}`}
                >
                  <Typography
                    component="h3"
                    sx={{
                      fontSize: '1.0625rem',
                      fontWeight: 500,
                      letterSpacing: '-0.01em',
                    }}
                  >
                    {question}
                  </Typography>
                </AccordionSummary>
                <AccordionDetails
                  id={`faq-panel-${index}`}
                  aria-labelledby={`faq-header-${index}`}
                >
                  <Typography variant="body2">{answer}</Typography>
                </AccordionDetails>
              </Accordion>
            ))}
          </Box>
        </Box>
      </Container>
    </Box>
  )
}
