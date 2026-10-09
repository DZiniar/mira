import type { ReactElement, ReactNode } from 'react'
import { Box, Button, Chip, Stack, Typography } from '@mui/material'
import { ArrowForwardRounded } from '@mui/icons-material'
import type { Theme } from '@mui/material/styles'
import { Link as RouterLink } from 'react-router-dom'
import { durations } from '../../lib/motion'
import { accentAlpha, radii } from '../../theme'
import { SurfaceCard } from '../common/SurfaceCard'

export type AgentTool = {
  name: string
  icon: ReactElement
}

export type AgentSummary = {
  id: string
  name: string
  description: string
  icon: ReactNode
  tools: AgentTool[]
  /** Marks a card in Your agents; built-in cards keep their plain overline. */
  custom?: boolean
  /** Card menu (edit, duplicate, archive) rendered at the top right. */
  actions?: ReactNode
}

type AgentCardProps = {
  agent: AgentSummary
}

/**
 * Marketplace card: names an agent, lists the tools it can call and offers a
 * single entry point into the chat. The button only carries the agent id for
 * now; the chat itself still runs the mock agent.
 */
export function AgentCard({ agent }: AgentCardProps) {
  return (
    <SurfaceCard component="article" interactive sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'flex-start' }}>
        <Box
          aria-hidden
          sx={{
            flexShrink: 0,
            width: 36,
            height: 36,
            display: 'grid',
            placeItems: 'center',
            borderRadius: `${radii.control}px`,
            backgroundColor: (theme: Theme) =>
              accentAlpha(theme.palette.mode, 0.08),
            color: 'primary.main',
            '& svg': { fontSize: 19 },
          }}
        >
          {agent.icon}
        </Box>

        <Box sx={{ minWidth: 0, flex: 1, pt: 0.25 }}>
          <Typography
            variant="overline"
            component="p"
            sx={{
              color: 'text.secondary',
              fontSize: '0.6875rem',
              lineHeight: 1.4,
            }}
          >
            {agent.tools.length} {agent.tools.length === 1 ? 'tool' : 'tools'}
            {agent.custom ? ' · Custom' : ''}
          </Typography>
          <Typography
            variant="h5"
            component="h2"
            sx={{ textWrap: 'balance' }}
          >
            {agent.name}
          </Typography>
        </Box>

        {agent.actions && (
          <Box sx={{ flexShrink: 0, mt: -0.5, mr: -0.5 }}>{agent.actions}</Box>
        )}
      </Stack>

      <Typography
        variant="body2"
        component="p"
        title={agent.description}
        sx={{
          color: 'text.secondary',
          mt: 1.25,
          textWrap: 'pretty',
          // Two lines keep every card the same height; the title shows the rest.
          display: '-webkit-box',
          WebkitBoxOrient: 'vertical',
          WebkitLineClamp: 2,
          overflow: 'hidden',
        }}
      >
        {agent.description}
      </Typography>

      <Box sx={{ flex: 1, mt: 1.5 }}>
        <Box
          component="ul"
          aria-label={`${agent.name} tools`}
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 0.5,
            m: 0,
            p: 0,
            listStyle: 'none',
          }}
        >
          {agent.tools.map((tool) => (
            <li key={tool.name}>
              <Chip
                size="small"
                icon={tool.icon}
                label={tool.name}
                sx={{
                  height: 22,
                  backgroundColor: 'action.hover',
                  color: 'text.secondary',
                  fontSize: '0.71875rem',
                  '& .MuiChip-icon': {
                    color: 'text.secondary',
                    fontSize: 14,
                    ml: 1,
                    mr: -0.25,
                  },
                  '& .MuiChip-label': { pl: 0.75, pr: 1.25 },
                }}
              />
            </li>
          ))}
        </Box>
      </Box>

      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          component={RouterLink}
          to={`/dashboard?agent=${agent.id}`}
          variant="contained"
          size="small"
          endIcon={<ArrowForwardRounded />}
          aria-label={`Open ${agent.name}`}
          sx={{
            '& .MuiButton-endIcon': {
              transition: `transform ${durations.hover}ms ease`,
            },
            '&:hover .MuiButton-endIcon': {
              transform: 'translateX(2px)',
            },
          }}
        >
          Open agent
        </Button>
      </Box>
    </SurfaceCard>
  )
}
