import { DescriptionOutlined } from '@mui/icons-material'
import {
  DocumentsEmptyState,
  DocumentsShell,
} from '../../components/documents/DocumentsShell'

export function DocumentsPage() {
  return (
    <DocumentsShell
      title="Documents"
      description="Source material that agents can read and cite while they answer."
    >
      <DocumentsEmptyState
        icon={<DescriptionOutlined />}
        title="No documents yet"
        description="Files and pages you add to the workspace will appear here."
      />
    </DocumentsShell>
  )
}
