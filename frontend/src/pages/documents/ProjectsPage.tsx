import { FolderOutlined } from '@mui/icons-material'
import {
  DocumentsEmptyState,
  DocumentsShell,
} from '../../components/documents/DocumentsShell'

export function ProjectsPage() {
  return (
    <DocumentsShell
      title="Projects"
      description="Projects group the agents and documents that belong to one piece of work."
    >
      <DocumentsEmptyState
        icon={<FolderOutlined />}
        title="No projects yet"
        description="Projects you and your team create will be listed here."
      />
    </DocumentsShell>
  )
}
