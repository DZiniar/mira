import { Box, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import {
  agentIconOptions,
  type AgentIconId,
} from '../../lib/agent-icons'
import { radii } from '../../theme'

/** Shared icon grid for the create dialog and agent settings. */
export function AgentIconPicker({
  value,
  onChange,
}: {
  value: AgentIconId
  onChange: (icon: AgentIconId) => void
}) {
  return (
    <Box>
      <Typography variant="subtitle2" component="p" sx={{ mb: 1 }}>
        Icon
      </Typography>
      <ToggleButtonGroup
        exclusive
        value={value}
        onChange={(_event, next: AgentIconId | null) => {
          if (next) onChange(next)
        }}
        aria-label="Agent icon"
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(6, 1fr)',
          gap: 0.75,
          '& .MuiToggleButtonGroup-grouped': {
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: `${radii.control}px !important`,
            m: 0,
            py: 1,
          },
        }}
      >
        {agentIconOptions.map(({ id, label, Icon }) => (
          <ToggleButton
            key={id}
            value={id}
            aria-label={label}
            title={label}
            sx={{ minWidth: 40, minHeight: 44 }}
          >
            <Icon fontSize="small" />
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Box>
  )
}
