import type { Theme } from '@mui/material/styles'
import { Box, Chip, FormHelperText, Paper, Stack, Typography } from '@mui/material'
import { agentTools, type AgentToolId } from '../../lib/agent-tools'
import { userAgentLimits } from '../../lib/user-agents'
import { accentAlpha, radii } from '../../theme'

/**
 * Allowlist picker shared by agent creation and settings. The agent gets only
 * the tools selected here; ids are the only thing sent to the backend.
 */
export function AgentToolPicker({
  value,
  onChange,
}: {
  value: AgentToolId[]
  onChange: (tools: AgentToolId[]) => void
}) {
  const toggle = (toolId: AgentToolId) => {
    const active = value.includes(toolId)
    if (active) {
      onChange(value.filter((id) => id !== toolId))
      return
    }
    if (value.length >= userAgentLimits.toolsMax) return
    onChange([...value, toolId])
  }

  const problem =
    value.length < userAgentLimits.toolsMin
      ? 'Pick at least one tool.'
      : value.length > userAgentLimits.toolsMax
        ? `Pick at most ${userAgentLimits.toolsMax} tools.`
        : null

  return (
    <Stack spacing={1.5}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        Pick what the agent may use. It gets only these tools; the instructions
        cannot add more.
      </Typography>
      {agentTools.map((tool) => {
        const selected = value.includes(tool.id)
        const Icon = tool.icon
        return (
          <Paper
            key={tool.id}
            component="button"
            type="button"
            role="checkbox"
            aria-checked={selected}
            variant="outlined"
            onClick={() => toggle(tool.id)}
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 1.5,
              width: '100%',
              p: 1.75,
              textAlign: 'start',
              cursor: 'pointer',
              font: 'inherit',
              color: 'inherit',
              borderColor: selected ? 'primary.main' : 'divider',
              backgroundColor: selected
                ? (theme: Theme) => accentAlpha(theme.palette.mode, 0.06)
                : 'background.paper',
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'primary.main',
                outlineOffset: 2,
              },
            }}
          >
            <Box
              sx={{
                width: 36,
                height: 36,
                flexShrink: 0,
                display: 'grid',
                placeItems: 'center',
                borderRadius: `${radii.control}px`,
                backgroundColor: 'action.hover',
                color: selected ? 'primary.main' : 'text.secondary',
              }}
            >
              <Icon fontSize="small" />
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="subtitle2" component="p">
                  {tool.label}
                </Typography>
                {tool.note && (
                  <Chip
                    size="small"
                    label={tool.note}
                    sx={{ height: 22, fontSize: '0.6875rem' }}
                  />
                )}
              </Stack>
              <Typography
                variant="caption"
                component="p"
                sx={{ color: 'text.secondary', mt: 0.25 }}
              >
                {tool.description}
              </Typography>
            </Box>
          </Paper>
        )
      })}
      {problem && <FormHelperText error>{problem}</FormHelperText>}
    </Stack>
  )
}
