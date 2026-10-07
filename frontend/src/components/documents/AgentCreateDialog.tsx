import { useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { CloseRounded, AddRounded } from '@mui/icons-material'
import type { AgentIconId } from '../../lib/agent-icons'
import type { AgentToolId } from '../../lib/agent-tools'
import { AgentIconPicker } from './AgentIconPicker'
import { AgentToolPicker } from './AgentToolPicker'
import {
  defaultAgentPrompt,
  defaultAgentTools,
} from '../../lib/agent-templates'
import {
  createUserAgent,
  userAgentLimits,
  type UserAgent,
} from '../../lib/user-agents'

/**
 * Creation asks for the card basics and the tool allowlist. Instructions and
 * starter prompts live in the agent settings, which opens from the card menu.
 */
export function AgentCreateDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (agent: UserAgent) => void
}) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [icon, setIcon] = useState<AgentIconId>('smart_toy')
  const [tools, setTools] = useState<AgentToolId[]>([...defaultAgentTools])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const trimmedName = name.trim()
  const nameProblem =
    trimmedName.length < userAgentLimits.nameMin ||
    trimmedName.length > userAgentLimits.nameMax
      ? `Name must be ${userAgentLimits.nameMin}–${userAgentLimits.nameMax} characters.`
      : null
  const descriptionProblem =
    description.trim().length > userAgentLimits.descriptionMax
      ? `Description must be at most ${userAgentLimits.descriptionMax} characters.`
      : null
  const toolsProblem =
    tools.length < userAgentLimits.toolsMin
      ? 'Pick at least one tool.'
      : tools.length > userAgentLimits.toolsMax
        ? `Pick at most ${userAgentLimits.toolsMax} tools.`
        : null
  const canCreate =
    nameProblem === null && descriptionProblem === null && toolsProblem === null

  const create = async () => {
    if (!canCreate || saving) return
    setSaving(true)
    setError(null)
    try {
      const agent = await createUserAgent({
        name: trimmedName,
        description: description.trim(),
        icon,
        systemPrompt: defaultAgentPrompt,
        tools,
        starters: [],
      })
      onCreated(agent)
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Could not create the agent.',
      )
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onClose}
      fullScreen={fullScreen}
      fullWidth
      maxWidth="sm"
      aria-labelledby="agent-create-title"
      slotProps={{
        paper: { component: 'form', onSubmit: (event: FormEvent) => {
          event.preventDefault()
          void create()
        } },
      }}
    >
      <DialogTitle
        id="agent-create-title"
        sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 1 }}
      >
        <Box component="span" sx={{ flex: 1 }}>
          New agent
        </Box>
        <IconButton aria-label="Close" onClick={onClose} disabled={saving}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
          Give the agent a name and pick the tools it may use. Instructions and
          starter prompts can be set up later in the agent settings.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} role="alert">
            {error}
          </Alert>
        )}

        <Stack spacing={2.5}>
          <TextField
            autoFocus
            label="Name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            size="small"
            helperText={
              nameProblem ??
              `${trimmedName.length}/${userAgentLimits.nameMax} · shown on the card and in chat`
            }
            error={name.length > 0 && nameProblem !== null}
            slotProps={{
              htmlInput: { maxLength: userAgentLimits.nameMax },
            }}
          />

          <TextField
            label="Description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            size="small"
            multiline
            minRows={2}
            maxRows={4}
            helperText={
              descriptionProblem ??
              `${description.length}/${userAgentLimits.descriptionMax} · one sentence on what it is for`
            }
            error={descriptionProblem !== null}
            slotProps={{
              htmlInput: { maxLength: userAgentLimits.descriptionMax },
            }}
          />

          <AgentIconPicker value={icon} onChange={setIcon} />

          <AgentToolPicker value={tools} onChange={setTools} />
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="contained"
          startIcon={<AddRounded />}
          disabled={!canCreate || saving}
        >
          {saving ? 'Creating…' : 'Create agent'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
