import { SmartToyOutlined } from '@mui/icons-material'
import {
  DocumentsEmptyState,
  DocumentsShell,
} from '../../components/documents/DocumentsShell'

export function AgentsPage() {
  return (
    <DocumentsShell
      title="Agents"
      description="Agents are the assistants that read your documents and answer questions about them."
    >
      <DocumentsEmptyState
        icon={<SmartToyOutlined />}
        title="No agents yet"
        description="Agents you add to the workspace will appear here."
      />
    </DocumentsShell>
  )
}
