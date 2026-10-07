import { createElement, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import {
  AddRounded,
  CloseRounded,
  DeleteOutlineRounded,
  SaveRounded,
} from '@mui/icons-material'
import type { Theme } from '@mui/material/styles'
import { agentIcon, type AgentIconId } from '../../lib/agent-icons'
import { AgentIconPicker } from './AgentIconPicker'
import { agentTool, type AgentToolId } from '../../lib/agent-tools'
import { AgentToolPicker } from './AgentToolPicker'
import {
  agentTemplates,
  type AgentTemplate,
} from '../../lib/agent-templates'
import {
  updateUserAgent,
  userAgentLimits,
  type UserAgent,
} from '../../lib/user-agents'
import { accentAlpha, radii } from '../../theme'

const tabs = ['General', 'Instructions', 'Tools'] as const

/** An editable starter with a stable key, so removing a row keeps its values. */
type StarterDraft = { id: string; text: string }

type Draft = {
  name: string
  description: string
  icon: AgentIconId
  systemPrompt: string
  tools: AgentToolId[]
  starters: StarterDraft[]
}

let nextStarterId = 0

function starterDraft(text: string): StarterDraft {
  nextStarterId += 1
  return { id: `starter-${nextStarterId}`, text }
}

function draftFrom(agent: UserAgent): Draft {
  return {
    name: agent.name,
    description: agent.description,
    icon: agent.icon,
    systemPrompt: agent.systemPrompt,
    tools: [...agent.tools],
    starters: agent.starters.map(starterDraft),
  }
}

function cleanStarters(starters: StarterDraft[]): string[] {
  return starters.map((starter) => starter.text.trim()).filter(Boolean)
}

/**
 * Settings for an existing user-built agent. Creation asks for a name and
 * tools; instructions, starter prompts and the tool allowlist are edited here.
 */
export function AgentSettingsDialog({
  open,
  agent,
  onClose,
  onSaved,
}: {
  open: boolean
  agent: UserAgent
  onClose: () => void
  onSaved: (agent: UserAgent) => void
}) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
  const [tab, setTab] = useState(0)
  // The parent mounts the dialog on open, so the initializer is the reset.
  const [draft, setDraft] = useState<Draft>(() => draftFrom(agent))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const starters = cleanStarters(draft.starters)
  const name = draft.name.trim()
  const prompt = draft.systemPrompt.trim()

  const generalProblem =
    name.length < userAgentLimits.nameMin || name.length > userAgentLimits.nameMax
      ? `Name must be ${userAgentLimits.nameMin}–${userAgentLimits.nameMax} characters.`
      : draft.description.trim().length > userAgentLimits.descriptionMax
        ? `Description must be at most ${userAgentLimits.descriptionMax} characters.`
        : starters.some(
            (starter) =>
              starter.length < userAgentLimits.starterMin ||
              starter.length > userAgentLimits.starterMax,
          )
          ? `Each starter must be ${userAgentLimits.starterMin}–${userAgentLimits.starterMax} characters.`
          : null

  const instructionsProblem =
    prompt.length < userAgentLimits.promptMin
      ? `Write at least ${userAgentLimits.promptMin} characters.`
      : prompt.length > userAgentLimits.promptMax
        ? `Instructions must be at most ${userAgentLimits.promptMax} characters.`
        : null

  const toolsProblem =
    draft.tools.length < userAgentLimits.toolsMin
      ? 'Pick at least one tool.'
      : draft.tools.length > userAgentLimits.toolsMax
        ? `Pick at most ${userAgentLimits.toolsMax} tools.`
        : null

  const canSave =
    generalProblem === null &&
    instructionsProblem === null &&
    toolsProblem === null

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const applyTemplate = (template: AgentTemplate) => {
    setDraft((current) => ({
      ...current,
      systemPrompt: template.prompt,
      tools: [...template.tools],
      icon: template.icon,
    }))
  }

  const save = async () => {
    if (!canSave || saving) return
    setSaving(true)
    setError(null)
    try {
      const saved = await updateUserAgent(agent.id, {
        name,
        description: draft.description.trim(),
        icon: draft.icon,
        systemPrompt: prompt,
        tools: draft.tools,
        starters,
      })
      onSaved(saved)
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Could not save the agent.',
      )
      setSaving(false)
    }
  }

  const previewIcon = agentIcon(draft.icon)
  const panelProps = (index: number) => ({
    role: 'tabpanel',
    id: `agent-settings-panel-${index}`,
    'aria-labelledby': `agent-settings-tab-${index}`,
  })

  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onClose}
      fullScreen={fullScreen}
      fullWidth
      maxWidth="md"
      aria-labelledby="agent-settings-title"
    >
      <DialogTitle
        id="agent-settings-title"
        sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 1 }}
      >
        <Box component="span" sx={{ flex: 1 }}>
          Agent settings
        </Box>
        <IconButton aria-label="Close" onClick={onClose} disabled={saving}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', px: { xs: 1, sm: 3 } }}>
        <Tabs
          value={tab}
          onChange={(_event, next: number) => setTab(next)}
          aria-label="Agent settings sections"
          variant={fullScreen ? 'fullWidth' : 'standard'}
        >
          {tabs.map((label, index) => (
            <Tab
              key={label}
              label={label}
              id={`agent-settings-tab-${index}`}
              aria-controls={`agent-settings-panel-${index}`}
            />
          ))}
        </Tabs>
      </Box>

      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} role="alert">
            {error}
          </Alert>
        )}

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 260px' },
            gap: { xs: 3, md: 4 },
            alignItems: 'start',
          }}
        >
          <Box>
            <Box {...panelProps(0)} hidden={tab !== 0}>
              {tab === 0 && (
                <Stack spacing={2.5}>
                  <TextField
                    autoFocus
                    label="Name"
                    value={draft.name}
                    onChange={(event) => set('name', event.target.value)}
                    required
                    size="small"
                    helperText={`${name.length}/${userAgentLimits.nameMax} · shown on the card and in chat`}
                    slotProps={{
                      htmlInput: { maxLength: userAgentLimits.nameMax },
                    }}
                    error={
                      name.length > 0 &&
                      name.length < userAgentLimits.nameMin
                    }
                  />

                  <TextField
                    label="Description"
                    value={draft.description}
                    onChange={(event) => set('description', event.target.value)}
                    size="small"
                    multiline
                    minRows={2}
                    maxRows={4}
                    slotProps={{
                      htmlInput: { maxLength: userAgentLimits.descriptionMax },
                    }}
                    helperText={`${draft.description.length}/${userAgentLimits.descriptionMax} · one sentence on what it is for`}
                  />

                  <AgentIconPicker
                    value={draft.icon}
                    onChange={(icon) => set('icon', icon)}
                  />

                  <Box>
                    <Stack
                      direction="row"
                      sx={{
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        mb: 0.5,
                      }}
                    >
                      <Typography variant="subtitle2" component="p">
                        Starter prompts
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: 'text.secondary' }}
                      >
                        {draft.starters.length}/{userAgentLimits.startersMax}
                      </Typography>
                    </Stack>
                    <Typography
                      variant="caption"
                      component="p"
                      sx={{ color: 'text.secondary', mb: 1.5 }}
                    >
                      Tappable suggestions in the empty chat. Optional.
                    </Typography>
                    <Stack spacing={1}>
                      {draft.starters.map((starter, index) => (
                        <Stack key={starter.id} direction="row" spacing={1}>
                          <TextField
                            value={starter.text}
                            onChange={(event) => {
                              const next = [...draft.starters]
                              next[index] = {
                                ...starter,
                                text: event.target.value,
                              }
                              set('starters', next)
                            }}
                            size="small"
                            fullWidth
                            placeholder="e.g. Summarise this week's news"
                            slotProps={{
                              htmlInput: {
                                maxLength: userAgentLimits.starterMax,
                              },
                            }}
                            error={
                              starter.text.trim().length > 0 &&
                              starter.text.trim().length <
                                userAgentLimits.starterMin
                            }
                            helperText={
                              starter.text.trim().length > 0 &&
                              starter.text.trim().length <
                                userAgentLimits.starterMin
                                ? 'Write at least 3 characters.'
                                : undefined
                            }
                          />
                          <IconButton
                            aria-label={`Remove starter ${index + 1}`}
                            onClick={() =>
                              set(
                                'starters',
                                draft.starters.filter(
                                  (item) => item.id !== starter.id,
                                ),
                              )
                            }
                            sx={{ flexShrink: 0 }}
                          >
                            <DeleteOutlineRounded fontSize="small" />
                          </IconButton>
                        </Stack>
                      ))}
                    </Stack>
                    <Button
                      startIcon={<AddRounded />}
                      size="small"
                      sx={{ mt: 1 }}
                      disabled={
                        draft.starters.length >= userAgentLimits.startersMax
                      }
                      onClick={() =>
                        set('starters', [
                          ...draft.starters,
                          starterDraft(''),
                        ])
                      }
                    >
                      Add starter
                    </Button>
                  </Box>
                </Stack>
              )}
            </Box>

            <Box {...panelProps(1)} hidden={tab !== 1}>
              {tab === 1 && (
                <Stack spacing={2}>
                  <TextField
                    label="Instructions"
                    value={draft.systemPrompt}
                    onChange={(event) =>
                      set('systemPrompt', event.target.value)
                    }
                    required
                    multiline
                    minRows={10}
                    maxRows={18}
                    helperText={
                      instructionsProblem ??
                      `${prompt.length}/${userAgentLimits.promptMax} · describe the task, tone, format and what to avoid`
                    }
                    slotProps={{
                      htmlInput: { maxLength: userAgentLimits.promptMax },
                    }}
                    error={
                      prompt.length > 0 && instructionsProblem !== null
                    }
                  />
                  <Box>
                    <Typography
                      variant="caption"
                      component="p"
                      sx={{ color: 'text.secondary', mb: 1 }}
                    >
                      Replace these instructions with a template, then change
                      anything:
                    </Typography>
                    <Stack spacing={1}>
                      {agentTemplates.map((template) => (
                        <Paper
                          key={template.id}
                          variant="outlined"
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.5,
                            p: 1.25,
                          }}
                        >
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography variant="subtitle2" component="p">
                              {template.label}
                            </Typography>
                            <Typography
                              variant="caption"
                              component="p"
                              sx={{ color: 'text.secondary' }}
                            >
                              {template.description}
                            </Typography>
                          </Box>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => applyTemplate(template)}
                          >
                            Use
                          </Button>
                        </Paper>
                      ))}
                    </Stack>
                  </Box>
                </Stack>
              )}
            </Box>

            <Box {...panelProps(2)} hidden={tab !== 2}>
              {tab === 2 && (
                <AgentToolPicker value={draft.tools} onChange={(tools) => set('tools', tools)} />
              )}
            </Box>
          </Box>

          <Box
            aria-label="Card preview"
            sx={{
              position: { md: 'sticky' },
              top: { md: 16 },
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: `${radii.surface}px`,
              p: 2,
              backgroundColor: 'background.paper',
            }}
          >
            <Typography
              variant="overline"
              component="p"
              sx={{ color: 'text.secondary' }}
            >
              Preview
            </Typography>
            <Stack
              direction="row"
              spacing={1.25}
              sx={{ alignItems: 'center', mt: 1 }}
            >
              <Box
                aria-hidden
                sx={{
                  width: 40,
                  height: 40,
                  flexShrink: 0,
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: `${radii.control}px`,
                  backgroundColor: (theme: Theme) =>
                    accentAlpha(theme.palette.mode, 0.08),
                  color: 'primary.main',
                }}
              >
                {createElement(previewIcon, { fontSize: 'small' })}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  variant="caption"
                  component="p"
                  sx={{ color: 'text.secondary' }}
                >
                  {draft.tools.length || 0}{' '}
                  {draft.tools.length === 1 ? 'tool' : 'tools'} · Custom
                </Typography>
                <Typography variant="subtitle1" component="p" noWrap>
                  {name || 'Agent name'}
                </Typography>
              </Box>
            </Stack>
            <Typography
              variant="caption"
              component="p"
              sx={{ color: 'text.secondary', mt: 1.25, minHeight: 32 }}
            >
              {draft.description.trim() || 'A short description of the agent.'}
            </Typography>
            <Stack
              direction="row"
              sx={{ flexWrap: 'wrap', gap: 0.5, mt: 1.5 }}
            >
              {draft.tools.map((toolId) => {
                const tool = agentTool(toolId)
                const Icon = tool.icon
                return (
                  <Chip
                    key={toolId}
                    size="small"
                    icon={<Icon />}
                    label={tool.label}
                    sx={{ height: 24, fontSize: '0.6875rem' }}
                  />
                )
              })}
            </Stack>
          </Box>
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
        <Typography
          variant="caption"
          sx={{ flex: 1, color: 'text.secondary', alignSelf: 'center' }}
        >
          Changes apply from the next message.
        </Typography>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="contained"
          startIcon={<SaveRounded />}
          disabled={!canSave || saving}
          onClick={() => void save()}
        >
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
