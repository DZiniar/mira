import type { ReactElement, ReactNode } from 'react'
import { Box, Chip, Paper, Stack, Typography } from '@mui/material'
import type { Theme } from '@mui/material/styles'
import { accentAlpha, cardShadow, radii } from '../../theme'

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
}

const cardSx = {
  p: { xs: 3, md: 4 },
  height: '100%',
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: `${radii.surface}px`,
  backgroundColor: 'background.paper',
  boxShadow: (theme: Theme) => cardShadow(theme.palette.mode),
} as const

type AgentCardProps = {
  agent: AgentSummary
}

/**
 * Read-only card that names an agent and lists the tools it can call.
 * No actions yet: the section is a preview of the planned agents.
 */
export function AgentCard({ agent }: AgentCardProps) {
  return (
    <Paper elevation={0} component="article" sx={cardSx}>
      <Stack spacing={2}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Box
            aria-hidden
            sx={{
              flexShrink: 0,
              width: 40,
              height: 40,
              display: 'grid',
              placeItems: 'center',
              borderRadius: `${radii.control}px`,
              backgroundColor: (theme: Theme) =>
                accentAlpha(theme.palette.mode, 0.08),
              color: 'primary.main',
              '& svg': { fontSize: 20 },
            }}
          >
            {agent.icon}
          </Box>
          <Typography
            variant="h3"
            component="h2"
            sx={{ fontSize: '1.125rem' }}
          >
            {agent.name}
          </Typography>
        </Stack>

        <Typography
          variant="body2"
          component="p"
          sx={{ color: 'text.secondary' }}
        >
          {agent.description}
        </Typography>

        <Box>
          <Typography
            variant="overline"
            component="h3"
            sx={{ display: 'block', color: 'text.secondary', mb: 1 }}
          >
            Tools
          </Typography>
          <Box
            component="ul"
            aria-label={`${agent.name} tools`}
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 1,
              m: 0,
              p: 0,
              listStyle: 'none',
            }}
          >
            {agent.tools.map((tool) => (
              <li key={tool.name}>
                <Chip
                  size="small"
                  variant="outlined"
                  icon={tool.icon}
                  label={tool.name}
                  sx={{ '& .MuiChip-icon': { color: 'text.secondary' } }}
                />
              </li>
            ))}
          </Box>
        </Box>
      </Stack>
    </Paper>
  )
}
