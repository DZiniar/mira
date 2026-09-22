import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Container,
  Typography,
} from '@mui/material'
import { AddRounded } from '@mui/icons-material'
import { useEffect, useRef, useState } from 'react'
import { SectionHeading } from '../components/SectionHeading'
import { ENTER_EASE, prefersReducedMotion } from '../lib/motion'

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

type FaqItemProps = {
  question: string
  answer: string
  index: number
}

/**
 * One question. The plus turns into a close mark; the panel itself expands
 * through the MUI accordion so screen readers keep the built-in disclosure
 * semantics.
 */
function FaqItem({ question, answer, index }: FaqItemProps) {
  const [expanded, setExpanded] = useState(false)
  const iconRef = useRef<SVGSVGElement>(null)
  const iconAngle = useRef(0)

  useEffect(() => {
    const element = iconRef.current
    if (!element || prefersReducedMotion()) return

    const from = iconAngle.current
    const to = expanded ? 45 : 0
    iconAngle.current = to

    const animation = element.animate(
      [
        { transform: `rotate(${from}deg)` },
        { transform: `rotate(${to}deg)` },
      ],
      { duration: 360, easing: ENTER_EASE, fill: 'forwards' },
    )

    return () => {
      animation.cancel()
    }
  }, [expanded])

  return (
    <Accordion expanded={expanded} onChange={(_, value) => setExpanded(value)}>
      <AccordionSummary
        expandIcon={<AddRounded ref={iconRef} />}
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
  )
}

export function Faq() {
  return (
    <Box
      component="section"
      id="faq"
      sx={{
        py: { xs: 5, md: 8 },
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
          <SectionHeading
            sticky
            eyebrow="FAQ"
            title="The short version."
            description="Still curious? Start a conversation — the best way to understand Mira is to talk to her."
          />

          <Box>
            {faqs.map(({ question, answer }, index) => (
              <FaqItem
                key={question}
                question={question}
                answer={answer}
                index={index}
              />
            ))}
          </Box>
        </Box>
      </Container>
    </Box>
  )
}
