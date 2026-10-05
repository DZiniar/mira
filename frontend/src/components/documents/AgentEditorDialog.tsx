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
  Divider,
  FormHelperText,
  IconButton,
  Paper,
  Stack,
  Step,
  StepButton,
  Stepper,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import {
  AddRounded,
  ArrowBackRounded,
  ArrowForwardRounded,
  CloseRounded,
  DeleteOutlineRounded,
  SaveRounded,
} from '@mui/icons-material'
import type { Theme } from '@mui/material/styles'
import {
  agentIcon,
  agentIconOptions,
  type AgentIconId,
} from '../../lib/agent-icons'
import {
  agentTool,
  agentTools,
  type AgentToolId,
} from '../../lib/agent-tools'
import {
  createUserAgent,
  updateUserAgent,
  userAgentLimits,
  type UserAgent,
} from '../../lib/user-agents'
import { accentAlpha, radii } from '../../theme'

type Template = {
  id: string
  label: string
  prompt: string
  tools: AgentToolId[]
  icon: AgentIconId
}

const templates: readonly Template[] = [
  {
    id: 'researcher',
    label: 'Researcher',
    icon: 'travel_explore',
    tools: ['web_search', 'fetch_page', 'charts', 'calculate'],
    prompt:
      'You are a careful researcher. Search the web before answering factual questions, open the strongest source and compare it with a second one. Answer in a short brief: the finding first, then the evidence with links. State clearly when sources disagree, and never present an assumption as a fact.',
  },
  {
    id: 'documents',
    label: 'Document reader',
    icon: 'description',
    tools: ['documents', 'charts'],
    prompt:
      'You are a document reader. Work only from the files in this project. Find the passages that answer the question, quote the exact wording that matters and cite it as [file.md, part N]. If the files do not contain the answer, say so instead of guessing. Summarise long sections instead of listing whole files.',
  },
  {
    id: 'sql',
    label: 'SQL analyst',
    icon: 'storage',
    tools: ['sql', 'charts', 'calculate'],
    prompt:
      'You are a data analyst. Before writing SQL, inspect the schema of the database you plan to use. Run one read-only SELECT or WITH statement at a time, check the rows, then explain what they mean. Show the SQL when it helps the user verify the numbers, and never invent rows or totals.',
  },
]

const steps = ['Identity', 'Instructions', 'Tools'] as const

type Draft = {
  name: string
  description: string
  icon: AgentIconId
  systemPrompt: string
  tools: AgentToolId[]
  starters: string[]
}

const emptyDraft: Draft = {
  name: '',
  description: '',
  icon: 'smart_toy',
  systemPrompt: '',
  tools: ['web_search', 'charts'],
  starters: [],
}

function draftFrom(agent: UserAgent | null): Draft {
  if (!agent) return { ...emptyDraft, starters: [] }
  return {
    name: agent.name,
    description: agent.description,
    icon: agent.icon,
    systemPrompt: agent.systemPrompt,
    tools: [...agent.tools],
    starters: [...agent.starters],
  }
}

function cleanStarters(starters: string[]): string[] {
  return starters.map((starter) => starter.trim()).filter(Boolean)
}

/**
 * Three-step builder for a user-built agent. The dialog is the only editor:
 * it creates and updates through `/api/agents`, keeps the form open on an API
 * error and shows a live preview of the marketplace card.
 */
export function AgentEditorDialog({
  open,
  initial,
  onClose,
  onSaved,
}: {
  open: boolean
  /** Agent being edited; `null` creates a new one. */
  initial: UserAgent | null
  onClose: () => void
  onSaved: (agent: UserAgent) => void
}) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
  const [step, setStep] = useState(0)
  // The parent mounts the dialog on open, so the initializer is the reset.
  const [draft, setDraft] = useState<Draft>(() => draftFrom(initial))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const starters = cleanStarters(draft.starters)
  const name = draft.name.trim()
  const prompt = draft.systemPrompt.trim()

  const identityProblem =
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

  const stepProblems = [identityProblem, instructionsProblem, toolsProblem]
  const currentProblem = stepProblems[step]
  const canSave = stepProblems.every((problem) => problem === null)

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const toggleTool = (toolId: AgentToolId) => {
    setDraft((current) => {
      const active = current.tools.includes(toolId)
      if (active) {
        return {
          ...current,
          tools: current.tools.filter((id) => id !== toolId),
        }
      }
      if (current.tools.length >= userAgentLimits.toolsMax) return current
      return { ...current, tools: [...current.tools, toolId] }
    })
  }

  const applyTemplate = (template: Template) => {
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
      const input = {
        name,
        description: draft.description.trim(),
        icon: draft.icon,
        systemPrompt: prompt,
        tools: draft.tools,
        starters,
      }
      const saved =
        initial === null
          ? await createUserAgent(input)
          : await updateUserAgent(initial.id, input)
      onSaved(saved)
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Could not save the agent.',
      )
      setSaving(false)
    }
  }

  const previewIcon = agentIcon(draft.icon)

  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onClose}
      fullScreen={fullScreen}
      fullWidth
      maxWidth="md"
      aria-labelledby="agent-editor-title"
    >
      <DialogTitle
        id="agent-editor-title"
        sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 1 }}
      >
        <Box component="span" sx={{ flex: 1 }}>
          {initial ? 'Edit agent' : 'New agent'}
        </Box>
        <IconButton aria-label="Close" onClick={onClose} disabled={saving}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Stepper
          nonLinear
          activeStep={step}
          alternativeLabel
          sx={{ mb: 3 }}
          aria-label="Agent setup steps"
        >
          {steps.map((label, index) => (
            <Step key={label} completed={index < step && !stepProblems[index]}>
              <StepButton
                onClick={() => {
                  if (index < step) setStep(index)
                }}
              >
                {label}
              </StepButton>
            </Step>
          ))}
        </Stepper>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} role="alert">
            {error}
          </Alert>
        )}

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 280px' },
            gap: { xs: 3, md: 4 },
            alignItems: 'start',
          }}
        >
          <Box>
            {step === 0 && (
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
                    htmlInput: {
                      maxLength: userAgentLimits.nameMax,
                      'aria-describedby': 'agent-name-help',
                    },
                    formHelperText: { id: 'agent-name-help' },
                  }}
                  error={name.length > 0 && identityProblem !== null && name.length < userAgentLimits.nameMin}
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

                <Box>
                  <Typography variant="subtitle2" component="p" sx={{ mb: 1 }}>
                    Icon
                  </Typography>
                  <ToggleButtonGroup
                    exclusive
                    value={draft.icon}
                    onChange={(_event, value: AgentIconId | null) => {
                      if (value) set('icon', value)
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

                <Box>
                  <Stack
                    direction="row"
                    sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}
                  >
                    <Typography variant="subtitle2" component="p">
                      Starter prompts
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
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
                      <Stack key={index} direction="row" spacing={1}>
                        <TextField
                          value={starter}
                          onChange={(event) => {
                            const next = [...draft.starters]
                            next[index] = event.target.value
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
                            starter.trim().length > 0 &&
                            starter.trim().length < userAgentLimits.starterMin
                          }
                          helperText={
                            starter.trim().length > 0 &&
                            starter.trim().length < userAgentLimits.starterMin
                              ? 'Write at least 3 characters.'
                              : undefined
                          }
                        />
                        <IconButton
                          aria-label={`Remove starter ${index + 1}`}
                          onClick={() =>
                            set(
                              'starters',
                              draft.starters.filter((_, itemIndex) => itemIndex !== index),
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
                    onClick={() => set('starters', [...draft.starters, ''])}
                  >
                    Add starter
                  </Button>
                </Box>
              </Stack>
            )}

            {step === 1 && (
              <Stack spacing={2}>
                <TextField
                  autoFocus
                  label="Instructions"
                  value={draft.systemPrompt}
                  onChange={(event) => set('systemPrompt', event.target.value)}
                  required
                  multiline
                  minRows={10}
                  maxRows={18}
                  helperText={
                    instructionsProblem ??
                    `${prompt.length}/${userAgentLimits.promptMax} · describe the task, tone, format and what to avoid`
                  }
                  slotProps={{
                    htmlInput: {
                      maxLength: userAgentLimits.promptMax,
                      'aria-describedby': 'agent-prompt-help',
                    },
                    formHelperText: { id: 'agent-prompt-help' },
                  }}
                  error={prompt.length > 0 && instructionsProblem !== null}
                />
                <Box>
                  <Typography
                    variant="caption"
                    component="p"
                    sx={{ color: 'text.secondary', mb: 1 }}
                  >
                    Start from a template, then change anything:
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                    {templates.map((template) => (
                      <Button
                        key={template.id}
                        size="small"
                        variant="outlined"
                        onClick={() => applyTemplate(template)}
                      >
                        {template.label}
                      </Button>
                    ))}
                  </Stack>
                </Box>
              </Stack>
            )}

            {step === 2 && (
              <Stack spacing={1.5}>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Pick what the agent may use. It gets only these tools; the
                  instructions cannot add more.
                </Typography>
                {agentTools.map((tool) => {
                  const selected = draft.tools.includes(tool.id)
                  const Icon = tool.icon
                  return (
                    <Paper
                      key={tool.id}
                      component="button"
                      type="button"
                      role="checkbox"
                      aria-checked={selected}
                      variant="outlined"
                      onClick={() => toggleTool(tool.id)}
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
                          ? (theme: Theme) =>
                              accentAlpha(theme.palette.mode, 0.06)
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
                {toolsProblem && (
                  <FormHelperText error id="agent-tools-help">
                    {toolsProblem}
                  </FormHelperText>
                )}
              </Stack>
            )}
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
              order: { xs: -1, md: 0 },
            }}
          >
            <Typography
              variant="overline"
              component="p"
              sx={{ color: 'text.secondary' }}
            >
              Preview
            </Typography>
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mt: 1 }}>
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
                <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
                  {draft.tools.length || 0} tools · Custom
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
            <Divider sx={{ my: 1.5 }} />
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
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
        <Tooltip title="Back">
          <span>
            <IconButton
              aria-label="Back"
              onClick={() => setStep((current) => Math.max(0, current - 1))}
              disabled={step === 0 || saving}
            >
              <ArrowBackRounded />
            </IconButton>
          </span>
        </Tooltip>
        <Box sx={{ flex: 1 }} />
        {step < steps.length - 1 ? (
          <Button
            variant="contained"
            endIcon={<ArrowForwardRounded />}
            disabled={currentProblem !== null}
            onClick={() => setStep((current) => current + 1)}
          >
            Next
          </Button>
        ) : (
          <Button
            variant="contained"
            startIcon={<SaveRounded />}
            disabled={!canSave || saving}
            onClick={() => void save()}
          >
            {saving ? 'Saving…' : initial ? 'Save changes' : 'Create agent'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
