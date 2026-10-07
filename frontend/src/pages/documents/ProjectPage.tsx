import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import {
  AddRounded,
  ArrowBackRounded,
  ArticleOutlined,
  AttachFileRounded,
  ChatBubbleOutlineRounded,
  DeleteOutlineRounded,
  DownloadRounded,
  ForumOutlined,
  InsertDriveFileOutlined,
  SmartToyOutlined,
} from '@mui/icons-material'
import type { Theme } from '@mui/material/styles'
import { Link as RouterLink, useParams } from 'react-router-dom'
import {
  DocumentsEmptyState,
  DocumentsShell,
} from '../../components/documents/DocumentsShell'
import { MarkdownText } from '../../components/chat/MarkdownText'
import {
  formatThreadTime,
  useChatThreadsRevision,
  type ChatThreadSummary,
} from '../../lib/chat-threads'
import { agentName } from '../../lib/agents'
import { useUserAgents } from '../../lib/user-agents'
import {
  PROJECT_FILE_ACCEPT,
  deleteProjectFile,
  downloadProjectFile,
  fetchProject,
  fetchProjectFileMarkdown,
  isAllowedProjectFile,
  uploadProjectFile,
  type ProjectDetail,
  type ProjectFile,
} from '../../lib/projects'
import { cardShadow, radii } from '../../theme'

const AGENT_IDS = ['analyst', 'documents', 'database'] as const

/** Shared shell for the two panes: equal height, each scrolling on its own. */
const panelSx = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: `${radii.surface}px`,
  backgroundColor: 'background.paper',
  boxShadow: (theme: Theme) => cardShadow(theme.palette.mode),
  overflow: 'hidden',
} as const

/** One project: its chats, plus entry points to start another one. */
export function ProjectPage() {
  const { projectId } = useParams<{ projectId: string }>()
  const revision = useChatThreadsRevision()
  const { agents: customAgents } = useUserAgents()
  const [project, setProject] = useState<ProjectDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [agentMenuAnchor, setAgentMenuAnchor] =
    useState<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!projectId) return

    let cancelled = false
    fetchProject(projectId).then(
      (next) => {
        if (cancelled) return
        setProject(next)
        setError(null)
      },
      () => {
        if (cancelled) return
        setError('This project could not be opened.')
      },
    )

    return () => {
      cancelled = true
    }
  }, [projectId, revision, reloadKey])

  const newChatHref = projectId
    ? `/dashboard/documents/projects/${projectId}/chat`
    : '/dashboard'

  const actions = useMemo(
    () => (
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Button
          component={RouterLink}
          to="/dashboard/documents/projects"
          variant="text"
          size="small"
          startIcon={<ArrowBackRounded />}
        >
          All projects
        </Button>
        <Button
          variant="outlined"
          startIcon={<SmartToyOutlined />}
          onClick={(event) => setAgentMenuAnchor(event.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={Boolean(agentMenuAnchor)}
        >
          Chat with agent
        </Button>
        <Button
          component={RouterLink}
          to={newChatHref}
          variant="contained"
          startIcon={<AddRounded />}
        >
          New chat
        </Button>
        <Menu
          anchorEl={agentMenuAnchor}
          open={Boolean(agentMenuAnchor)}
          onClose={() => setAgentMenuAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        >
          {AGENT_IDS.map((agentId) => (
            <MenuItem
              key={agentId}
              component={RouterLink}
              to={`${newChatHref}?agent=${agentId}`}
              onClick={() => setAgentMenuAnchor(null)}
            >
              {agentName(agentId)}
            </MenuItem>
          ))}
          {customAgents.map((agent) => (
            <MenuItem
              key={agent.id}
              component={RouterLink}
              to={`${newChatHref}?agent=${agent.id}`}
              onClick={() => setAgentMenuAnchor(null)}
            >
              {agent.name}
            </MenuItem>
          ))}
        </Menu>
      </Stack>
    ),
    [agentMenuAnchor, customAgents, newChatHref],
  )

  if (error) {
    return (
      <DocumentsShell
        overline="Projects"
        title="Project"
        description="Open a project to see its chats."
      >
        <DocumentsEmptyState
          icon={<ForumOutlined />}
          title={error}
          description="The project may have been removed, or it belongs to another account."
        />
      </DocumentsShell>
    )
  }

  if (!project) {
    return (
      <DocumentsShell
        overline="Projects"
        title="Project"
        description="Loading the project and its chats…"
        maxWidth="lg"
      >
        <ProjectChatsSkeleton />
      </DocumentsShell>
    )
  }

  return (
    <DocumentsShell
      overline="Projects"
      title={project.name}
      description={project.description || 'No description yet.'}
      maxWidth="lg"
      actions={actions}
      fill
    >
      <Stack spacing={3} sx={{ flex: 1, minHeight: 0 }}>
        <ProjectChatsPanel
          projectId={project.id}
          threads={project.threads}
        />
        <ProjectFilesPanel
          projectId={project.id}
          files={project.files}
          onChanged={() => setReloadKey((value) => value + 1)}
        />
      </Stack>
    </DocumentsShell>
  )
}

type ProjectChatsPanelProps = {
  projectId: string
  threads: ChatThreadSummary[]
}

/** The project's conversations in their own scrollable pane. */
function ProjectChatsPanel({ projectId, threads }: ProjectChatsPanelProps) {
  return (
    <Paper elevation={0} sx={panelSx}>
      <Box
        sx={{
          flexShrink: 0,
          px: { xs: 2, md: 3 },
          py: 2,
        }}
      >
        <Typography variant="h3" component="h2" sx={{ fontSize: '1.0625rem' }}>
          Chats
        </Typography>
        <Typography
          variant="body2"
          component="p"
          sx={{ color: 'text.secondary', mt: 0.25 }}
        >
          {threads.length === 1 ? '1 chat' : `${threads.length} chats`}
        </Typography>
      </Box>

      {threads.length === 0 ? (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            display: 'grid',
            placeItems: 'center',
            textAlign: 'center',
            px: { xs: 2, md: 3 },
            py: 3,
            borderTop: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Box>
            <Typography
              variant="h3"
              component="h3"
              sx={{ fontSize: '1.125rem' }}
            >
              No chats in this project yet
            </Typography>
            <Typography
              variant="body2"
              component="p"
              sx={{ color: 'text.secondary', mt: 1 }}
            >
              Start a new chat, or pick one of the marketplace agents to work
              on this project.
            </Typography>
          </Box>
        </Box>
      ) : (
        <List
          disablePadding
          aria-label="Project chats"
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
          }}
        >
          {threads.map((thread) => (
            <ListItemButton
              key={thread.id}
              component={RouterLink}
              to={`/dashboard/documents/projects/${projectId}/chat/${thread.id}`}
              sx={{
                gap: 2,
                px: { xs: 2, md: 3 },
                py: 1.5,
                minHeight: 64,
                borderTop: '1px solid',
                borderColor: 'divider',
                color: 'text.primary',
                '&:hover': { backgroundColor: 'action.hover' },
              }}
            >
              <Box
                aria-hidden
                sx={{
                  flexShrink: 0,
                  width: 36,
                  height: 36,
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: `${radii.control}px`,
                  backgroundColor: 'action.hover',
                  color: 'text.secondary',
                  '& svg': { fontSize: 18 },
                }}
              >
                <ChatBubbleOutlineRounded />
              </Box>
              <ListItemText
                primary={thread.title}
                secondary={thread.agentName ?? agentName(thread.agentId) ?? 'Mira default agent'}
                slotProps={{
                  primary: {
                    noWrap: true,
                    title: thread.title,
                    sx: { fontSize: '0.9375rem', fontWeight: 500 },
                  },
                  secondary: {
                    noWrap: true,
                    sx: { fontSize: '0.75rem', color: 'text.secondary' },
                  },
                }}
              />
              <Typography
                variant="caption"
                sx={{ flexShrink: 0, color: 'text.secondary' }}
              >
                {formatThreadTime(thread.updatedAt)}
              </Typography>
            </ListItemButton>
          ))}
        </List>
      )}
    </Paper>
  )
}

type ProjectFilesPanelProps = {
  projectId: string
  files: ProjectFile[]
  onChanged: () => void
}

/** Files that belong to the project, with upload, download and remove actions. */
function ProjectFilesPanel({
  projectId,
  files,
  onChanged,
}: ProjectFilesPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [uploading, setUploading] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ProjectFile | null>(null)
  const [preview, setPreview] = useState<{
    name: string
    markdown: string
  } | null>(null)
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const pickFiles = () => inputRef.current?.click()

  const upload = async (selected: File[]) => {
    if (!selected.length || uploading) return

    if (!selected.every(isAllowedProjectFile)) {
      setError('Only .txt, .md, .pdf and .docx files can be uploaded.')
      return
    }

    setUploading(true)
    setError(null)
    let uploaded = 0

    try {
      for (const file of selected) {
        await uploadProjectFile(projectId, file)
        uploaded += 1
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not upload the file.',
      )
    } finally {
      setUploading(false)
      if (uploaded > 0) onChanged()
    }
  }

  const download = async (file: ProjectFile) => {
    setError(null)
    try {
      await downloadProjectFile(projectId, file)
    } catch {
      setError('Could not download the file.')
    }
  }

  const openMarkdown = async (file: ProjectFile) => {
    setPreviewLoadingId(file.id)
    setError(null)
    try {
      const markdown = await fetchProjectFileMarkdown(projectId, file.id)
      setPreview({ name: file.name, markdown })
    } catch {
      setError('Could not open the file.')
    } finally {
      setPreviewLoadingId(null)
    }
  }

  const remove = async () => {
    if (!deleteTarget) return
    const file = deleteTarget

    setDeletingId(file.id)
    setError(null)
    try {
      await deleteProjectFile(projectId, file.id)
      setDeleteTarget(null)
      onChanged()
    } catch {
      setError('Could not delete the file.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <Paper elevation={0} sx={panelSx}>
      <Box
        sx={{
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          flexWrap: 'wrap',
          px: { xs: 2, md: 3 },
          py: 2,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="h3"
            component="h2"
            sx={{ fontSize: '1.0625rem' }}
          >
            Files
          </Typography>
          <Typography
            variant="body2"
            component="p"
            sx={{ color: 'text.secondary', mt: 0.25 }}
          >
            {files.length === 1
              ? '1 file'
              : `${files.length} files`}
          </Typography>
        </Box>

        <Button
          variant="outlined"
          size="small"
          startIcon={<AttachFileRounded />}
          onClick={pickFiles}
          disabled={uploading}
        >
          {uploading ? 'Uploading…' : 'Upload files'}
        </Button>
      </Box>

      {uploading && <LinearProgress sx={{ flexShrink: 0 }} />}

      {error && (
        <Typography
          variant="body2"
          role="alert"
          sx={{
            flexShrink: 0,
            px: { xs: 2, md: 3 },
            py: 1.5,
            color: 'error.main',
          }}
        >
          {error}
        </Typography>
      )}

      {files.length === 0 ? (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            display: 'grid',
            placeItems: 'center',
            px: { xs: 2, md: 3 },
            py: 3,
            borderTop: '1px solid',
            borderColor: 'divider',
            textAlign: 'center',
          }}
        >
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            No files yet. Upload .txt, .md, .pdf, or .docx files to keep them
            with this project.
          </Typography>
        </Box>
      ) : (
        <List
          disablePadding
          aria-label="Project files"
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
          }}
        >
          {files.map((file) => (
            <ListItem
              key={file.id}
              sx={{
                gap: 2,
                px: { xs: 2, md: 3 },
                py: 1.5,
                borderTop: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Box
                aria-hidden
                sx={{
                  flexShrink: 0,
                  width: 36,
                  height: 36,
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: `${radii.control}px`,
                  backgroundColor: 'action.hover',
                  color: 'text.secondary',
                  '& svg': { fontSize: 18 },
                }}
              >
                <InsertDriveFileOutlined />
              </Box>
              <ListItemText
                primary={file.name}
                secondary={`${formatFileSize(file.size)} · ${formatThreadTime(file.createdAt)}`}
                slotProps={{
                  primary: {
                    noWrap: true,
                    title: file.name,
                    sx: { fontSize: '0.9375rem', fontWeight: 500 },
                  },
                  secondary: {
                    noWrap: true,
                    sx: { fontSize: '0.75rem', color: 'text.secondary' },
                  },
                }}
              />
              <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                <IconButton
                  size="small"
                  aria-label={`Open ${file.name}`}
                  onClick={() => void openMarkdown(file)}
                  disabled={previewLoadingId === file.id}
                  sx={{ minWidth: 44, minHeight: 44 }}
                >
                  <ArticleOutlined fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  aria-label={`Download ${file.name}`}
                  onClick={() => void download(file)}
                  sx={{ minWidth: 44, minHeight: 44 }}
                >
                  <DownloadRounded fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  aria-label={`Delete ${file.name}`}
                  onClick={() => setDeleteTarget(file)}
                  disabled={deletingId === file.id}
                  sx={{ minWidth: 44, minHeight: 44 }}
                >
                  <DeleteOutlineRounded fontSize="small" />
                </IconButton>
              </Stack>
            </ListItem>
          ))}
        </List>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={PROJECT_FILE_ACCEPT}
        multiple
        hidden
        onChange={(event) => {
          const selected = Array.from(event.target.files ?? [])
          event.target.value = ''
          void upload(selected)
        }}
      />

      <Dialog
        open={deleteTarget !== null}
        onClose={() => {
          if (deletingId === null) setDeleteTarget(null)
        }}
        role="alertdialog"
        aria-labelledby="delete-file-title"
        aria-describedby="delete-file-description"
      >
        <DialogTitle id="delete-file-title">
          Delete {deleteTarget?.name}?
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="delete-file-description">
            The file is removed from this project. This cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setDeleteTarget(null)}
            disabled={deletingId !== null}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => void remove()}
            disabled={deletingId !== null}
          >
            {deletingId !== null ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle sx={{ pr: 6 }}>{preview?.name}</DialogTitle>
        <DialogContent dividers>
          {preview && <MarkdownText text={preview.markdown} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreview(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  )
}

/** Short size label for a file row: bytes, KB, MB or GB. */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`

  const units = ['KB', 'MB', 'GB'] as const
  let value = bytes / 1024
  let unit = 0

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }

  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`
}

function ProjectChatsSkeleton() {
  return (
    <Paper
      elevation={0}
      aria-busy="true"
      sx={{
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: `${radii.surface}px`,
        backgroundColor: 'background.paper',
        p: { xs: 2, md: 3 },
      }}
    >
      {[0, 1, 2].map((index) => (
        <Stack
          key={index}
          direction="row"
          spacing={2}
          sx={{ alignItems: 'center', py: 1.5 }}
        >
          <Skeleton variant="rounded" width={36} height={36} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Skeleton width="48%" height={14} />
            <Skeleton width="28%" height={10} sx={{ mt: 0.5 }} />
          </Box>
          <Skeleton width={40} height={10} />
        </Stack>
      ))}
    </Paper>
  )
}
