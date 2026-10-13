import { useState, type ReactNode } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogContentText,
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Skeleton,
  Snackbar,
  Typography,
} from '@mui/material'
import {
  AddRounded,
  ArchiveOutlined,
  ArticleOutlined,
  CalculateOutlined,
  ContentCopyRounded,
  DescriptionOutlined,
  FindInPageOutlined,
  FormatQuoteOutlined,
  InsightsOutlined,
  InsertChartOutlined,
  LanguageOutlined,
  MenuBookOutlined,
  MoreVertRounded,
  SettingsOutlined,
  StorageOutlined,
  TableChartOutlined,
  TableRowsOutlined,
  TravelExploreOutlined,
} from '@mui/icons-material'
import { DocumentsShell } from '../../components/documents/DocumentsShell'
import {
  AgentCard,
  type AgentSummary,
} from '../../components/documents/AgentCard'
import { AgentCreateDialog } from '../../components/documents/AgentCreateDialog'
import { AgentSettingsDialog } from '../../components/documents/AgentSettingsDialog'
import { DialogFooter, DialogHeader } from '../../components/common/DialogParts'
import { cardGrid } from '../../components/common/layouts'
import { agentIcon } from '../../lib/agent-icons'
import { agentTool } from '../../lib/agent-tools'
import { agentNames } from '../../lib/agents'
import { durations } from '../../lib/motion'
import {
  archiveUserAgent,
  createUserAgent,
  notifyUserAgentsChanged,
  useUserAgents,
  type UserAgent,
} from '../../lib/user-agents'
import { radii } from '../../theme'

const agents: AgentSummary[] = [
  {
    id: 'analyst',
    name: agentNames.analyst,
    description:
      'Researches a question across the web and turns the findings into a short answer with charts.',
    icon: <InsightsOutlined />,
    tools: [
      { name: 'Web search', icon: <TravelExploreOutlined /> },
      { name: 'Page fetch', icon: <LanguageOutlined /> },
      { name: 'Charts', icon: <InsertChartOutlined /> },
      { name: 'Calculator', icon: <CalculateOutlined /> },
    ],
  },
  {
    id: 'documents',
    name: agentNames.documents,
    description:
      'Reads the documents in a project, finds the right passages and answers with citations.',
    icon: <DescriptionOutlined />,
    tools: [
      { name: 'Document list', icon: <MenuBookOutlined /> },
      { name: 'Document search', icon: <FindInPageOutlined /> },
      { name: 'Read document', icon: <ArticleOutlined /> },
      { name: 'Cite sources', icon: <FormatQuoteOutlined /> },
    ],
  },
  {
    id: 'database',
    name: agentNames.database,
    description:
      'Answers questions from three bundled SQLite databases: recruiting, commerce and support.',
    icon: <StorageOutlined />,
    tools: [
      { name: 'SQL query', icon: <StorageOutlined /> },
      { name: 'Table schema', icon: <TableChartOutlined /> },
      { name: 'Database list', icon: <TableRowsOutlined /> },
      { name: 'Charts', icon: <InsertChartOutlined /> },
    ],
  },
]

function customSummary(
  agent: UserAgent,
  actions: (agent: UserAgent) => ReactNode,
): AgentSummary {
  const Icon = agentIcon(agent.icon)
  return {
    id: agent.id,
    name: agent.name,
    description: agent.description,
    icon: <Icon />,
    custom: true,
    actions: actions(agent),
    tools: agent.tools.map((toolId) => {
      const tool = agentTool(toolId)
      const ToolIcon = tool.icon
      return { name: tool.label, icon: <ToolIcon /> }
    }),
  }
}

const gridSx = {
  ...cardGrid,
  m: 0,
  p: 0,
  listStyle: 'none',
} as const

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <Typography
      variant="h4"
      component="h2"
      sx={{ mt: 3, mb: 3 }}
    >
      {children}
    </Typography>
  )
}

export function AgentsPage() {
  const { agents: customAgents, loading, error } = useUserAgents()
  const [createOpen, setCreateOpen] = useState(false)
  const [settingsAgent, setSettingsAgent] = useState<UserAgent | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<UserAgent | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [menuAgent, setMenuAgent] = useState<UserAgent | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const openCreate = () => {
    setCreateOpen(true)
  }

  const openSettings = (agent: UserAgent) => {
    setSettingsAgent(agent)
    setMenuAnchor(null)
  }

  const duplicate = async (agent: UserAgent) => {
    setMenuAnchor(null)
    const suffix = ' copy'
    const base = agent.name.slice(0, 40 - suffix.length).trimEnd()
    try {
      await createUserAgent({
        name: `${base}${suffix}`,
        description: agent.description,
        icon: agent.icon,
        systemPrompt: agent.systemPrompt,
        tools: agent.tools,
        starters: agent.starters,
      })
      notifyUserAgentsChanged()
      setNotice(`Duplicated ${agent.name}.`)
    } catch (caught) {
      setNotice(
        caught instanceof Error ? caught.message : 'Could not duplicate the agent.',
      )
    }
  }

  const archive = async () => {
    if (!archiveTarget) return
    try {
      await archiveUserAgent(archiveTarget.id)
      notifyUserAgentsChanged()
      setNotice(`Archived ${archiveTarget.name}.`)
    } catch (caught) {
      setNotice(
        caught instanceof Error ? caught.message : 'Could not archive the agent.',
      )
    } finally {
      setArchiveTarget(null)
    }
  }

  const actionsFor = (agent: UserAgent) => (
    <IconButton
      aria-label={`Actions for ${agent.name}`}
      size="small"
      sx={{ minWidth: 44, minHeight: 44 }}
      onClick={(event) => {
        setMenuAgent(agent)
        setMenuAnchor(event.currentTarget)
      }}
    >
      <MoreVertRounded fontSize="small" />
    </IconButton>
  )

  return (
    <DocumentsShell
      overline="Marketplace"
      title="Agent marketplace"
      description="Ready-made agents for research, documents and database work — or build your own."
      maxWidth="lg"
      actions={
        <Button
          variant="contained"
          startIcon={<AddRounded />}
          onClick={openCreate}
        >
          New agent
        </Button>
      }
    >
      <SectionHeading>Built-in agents</SectionHeading>
      <Box component="ul" sx={gridSx}>
        {agents.map((agent) => (
          <li key={agent.id}>
            <AgentCard agent={agent} />
          </li>
        ))}
      </Box>

      <SectionHeading>Your agents</SectionHeading>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        // Hold the grid's height while the agents load, so the page does not
        // jump from an empty section to a full one.
        <Box
          aria-busy="true"
          sx={gridSx}
        >
          {[0, 1, 2].map((index) => (
            <Skeleton
              key={index}
              variant="rounded"
              height={216}
              sx={{ borderRadius: `${radii.surface}px` }}
            />
          ))}
        </Box>
      ) : customAgents.length === 0 ? (
        <Box
          sx={{
            border: '1px dashed',
            borderColor: 'divider',
            borderRadius: `${radii.surface}px`,
            p: { xs: 3, md: 4 },
            textAlign: 'center',
            backgroundColor: 'background.paper',
          }}
        >
          <Typography variant="h5" component="h3">
            Build an agent for your own work
          </Typography>
          <Typography
            variant="body2"
            sx={{ color: 'text.secondary', mt: 1, mx: 'auto', maxWidth: 380 }}
          >
            Your own instructions, tools and starter prompts.
          </Typography>
        </Box>
      ) : (
        <Box component="ul" sx={gridSx}>
          {customAgents.map((agent) => (
            <li key={agent.id}>
              <AgentCard agent={customSummary(agent, actionsFor)} />
            </li>
          ))}
        </Box>
      )}

      {createOpen && (
        <AgentCreateDialog
          open
          onClose={() => setCreateOpen(false)}
          onCreated={(agent) => {
            notifyUserAgentsChanged()
            setCreateOpen(false)
            setNotice(`${agent.name} created. Open it or adjust its settings.`)
          }}
        />
      )}

      {settingsAgent && (
        <AgentSettingsDialog
          open
          agent={settingsAgent}
          onClose={() => setSettingsAgent(null)}
          onSaved={(agent) => {
            notifyUserAgentsChanged()
            setSettingsAgent(null)
            setNotice(`Saved ${agent.name}.`)
          }}
        />
      )}

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
      >
        <MenuItem
          onClick={() => {
            if (menuAgent) openSettings(menuAgent)
          }}
        >
          <ListItemIcon>
            <SettingsOutlined fontSize="small" />
          </ListItemIcon>
          <ListItemText>Settings</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menuAgent) void duplicate(menuAgent)
          }}
        >
          <ListItemIcon>
            <ContentCopyRounded fontSize="small" />
          </ListItemIcon>
          <ListItemText>Duplicate</ListItemText>
        </MenuItem>
        <Divider />
        <MenuItem
          onClick={() => {
            setArchiveTarget(menuAgent)
            setMenuAnchor(null)
          }}
        >
          <ListItemIcon>
            <ArchiveOutlined fontSize="small" />
          </ListItemIcon>
          <ListItemText>Archive</ListItemText>
        </MenuItem>
      </Menu>

      <Dialog
        open={archiveTarget !== null}
        onClose={() => setArchiveTarget(null)}
        aria-labelledby="archive-agent-title"
      >
        <DialogHeader
          id="archive-agent-title"
          title={`Archive ${archiveTarget?.name ?? ''}?`}
          onClose={() => setArchiveTarget(null)}
        />
        <DialogContent>
          <DialogContentText>
            Old conversations keep working; the agent leaves the marketplace.
          </DialogContentText>
        </DialogContent>
        <DialogFooter>
          <Button onClick={() => setArchiveTarget(null)}>Cancel</Button>
          <Button color="error" onClick={() => void archive()}>
            Archive
          </Button>
        </DialogFooter>
      </Dialog>

      <Snackbar
        open={notice !== null}
        autoHideDuration={durations.notice}
        onClose={() => setNotice(null)}
        message={notice}
      />
    </DocumentsShell>
  )
}
