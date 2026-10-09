import { useState, type FormEvent } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { AddRounded, FolderOutlined } from '@mui/icons-material'
import { Link as RouterLink } from 'react-router-dom'
import {
  DocumentsEmptyState,
  DocumentsShell,
} from '../../components/documents/DocumentsShell'
import { createProject, useProjects, type ProjectSummary } from '../../lib/projects'
import { radii } from '../../theme'
import { DialogFooter, DialogHeader } from '../../components/common/DialogParts'
import { SurfaceCard } from '../../components/common/SurfaceCard'

export function ProjectsPage() {
  const { projects, error, loading, reload } = useProjects()
  const [dialogOpen, setDialogOpen] = useState(false)

  return (
    <DocumentsShell
      overline="Projects"
      title="Projects"
      description="Projects keep the conversations about one piece of work in one place."
      maxWidth="lg"
      actions={
        <Button
          variant="contained"
          startIcon={<AddRounded />}
          onClick={() => setDialogOpen(true)}
        >
          New project
        </Button>
      }
    >
      {loading ? (
        <ProjectGridSkeleton />
      ) : error ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {error}
        </Typography>
      ) : projects.length === 0 ? (
        <DocumentsEmptyState
          icon={<FolderOutlined />}
          title="No projects yet"
          description="Create a project to group chats, files and databases around one piece of work."
        />
      ) : (
        <Box
          component="ul"
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              md: 'repeat(2, minmax(0, 1fr))',
              lg: 'repeat(3, minmax(0, 1fr))',
            },
            gap: 3,
            m: 0,
            p: 0,
            listStyle: 'none',
          }}
        >
          {projects.map((project) => (
            <li key={project.id}>
              <ProjectCard project={project} />
            </li>
          ))}
        </Box>
      )}

      <NewProjectDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreated={() => {
          setDialogOpen(false)
          reload()
        }}
      />
    </DocumentsShell>
  )
}

function ProjectCard({ project }: { project: ProjectSummary }) {
  return (
    <SurfaceCard component="article" interactive sx={{ p: { xs: 2.5, md: 3 }, height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
        <Box
          aria-hidden
          sx={{
            flexShrink: 0,
            width: 44,
            height: 44,
            display: 'grid',
            placeItems: 'center',
            borderRadius: `${radii.control}px`,
            backgroundColor: 'action.hover',
            color: 'primary.main',
            '& svg': { fontSize: 22 },
          }}
        >
          <FolderOutlined />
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
            {project.chatCount === 1
              ? '1 chat'
              : `${project.chatCount} chats`}
          </Typography>
          <Typography
            variant="h5"
            component="h2"
            sx={{
              textWrap: 'balance',
            }}
          >
            {project.name}
          </Typography>
        </Box>
      </Stack>

      <Typography
        variant="body2"
        component="p"
        sx={{ color: 'text.secondary', mt: 1.5, textWrap: 'pretty' }}
      >
        {project.description || 'No description yet.'}
      </Typography>

      <Box sx={{ flex: 1 }} />

      <Button
        component={RouterLink}
        to={`/dashboard/documents/projects/${project.id}`}
        variant="outlined"
        fullWidth
        sx={{ mt: 2.5 }}
      >
        Open project
      </Button>
    </SurfaceCard>
  )
}

function ProjectGridSkeleton() {
  return (
    <Box
      aria-busy="true"
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          md: 'repeat(2, minmax(0, 1fr))',
          lg: 'repeat(3, minmax(0, 1fr))',
        },
        gap: 3,
      }}
    >
      {[0, 1, 2].map((index) => (
        <SurfaceCard key={index} sx={{ p: { xs: 2.5, md: 3 }, minHeight: 188 }}>
          <Skeleton variant="rounded" width={44} height={44} />
          <Skeleton width="70%" height={18} sx={{ mt: 2 }} />
          <Skeleton width="100%" height={12} sx={{ mt: 1 }} />
          <Skeleton width="86%" height={12} />
          <Skeleton variant="rounded" height={36} sx={{ mt: 3 }} />
        </SurfaceCard>
      ))}
    </Box>
  )
}

type NewProjectDialogProps = {
  open: boolean
  onClose: () => void
  onCreated: () => void
}

function NewProjectDialog({ open, onClose, onCreated }: NewProjectDialogProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reset = () => {
    setName('')
    setDescription('')
    setError(null)
    setSubmitting(false)
  }

  const close = () => {
    if (submitting) return
    reset()
    onClose()
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || submitting) return

    setSubmitting(true)
    setError(null)
    try {
      await createProject({
        name: trimmed,
        description: description.trim(),
      })
      reset()
      onCreated()
    } catch {
      setError('Could not create the project.')
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth="xs"
      slotProps={{ paper: { component: 'form', onSubmit: submit } }}
    >
      <DialogHeader title="New project" onClose={close} />
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            autoFocus
            required
            label="Name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 80 } }}
          />
          <TextField
            label="Description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            multiline
            minRows={3}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          {error && (
            <Typography variant="body2" role="alert" sx={{ color: 'error.main' }}>
              {error}
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogFooter>
        <Button onClick={close} disabled={submitting}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="contained"
          disabled={submitting || !name.trim()}
        >
          {submitting ? 'Creating…' : 'Create project'}
        </Button>
      </DialogFooter>
    </Dialog>
  )
}
