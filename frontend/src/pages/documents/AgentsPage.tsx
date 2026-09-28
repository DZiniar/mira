import { Box } from '@mui/material'
import {
  AccountTreeOutlined,
  CalculateOutlined,
  DescriptionOutlined,
  InsightsOutlined,
  InsertChartOutlined,
  LanguageOutlined,
  ReceiptLongOutlined,
  SearchOutlined,
  StorageOutlined,
  TableChartOutlined,
  TravelExploreOutlined,
  TroubleshootOutlined,
} from '@mui/icons-material'
import { DocumentsShell } from '../../components/documents/DocumentsShell'
import {
  AgentCard,
  type AgentSummary,
} from '../../components/documents/AgentCard'

const agents: AgentSummary[] = [
  {
    id: 'analyst',
    name: 'Analyst',
    description:
      'Researches a question across the web and the workspace, then turns the findings into a short answer with charts.',
    icon: <InsightsOutlined />,
    tools: [
      { name: 'Web search', icon: <TravelExploreOutlined /> },
      { name: 'Page fetch', icon: <LanguageOutlined /> },
      { name: 'Document search', icon: <DescriptionOutlined /> },
      { name: 'Charts', icon: <InsertChartOutlined /> },
      { name: 'Calculator', icon: <CalculateOutlined /> },
    ],
  },
  {
    id: 'investigator',
    name: 'Investigator',
    description:
      'Follows an incident through application logs and the production database, and reports what broke and when.',
    icon: <TroubleshootOutlined />,
    tools: [
      { name: 'Log search', icon: <SearchOutlined /> },
      { name: 'Log context', icon: <ReceiptLongOutlined /> },
      { name: 'SQL query', icon: <StorageOutlined /> },
      { name: 'Table schema', icon: <TableChartOutlined /> },
      { name: 'Explain plan', icon: <AccountTreeOutlined /> },
    ],
  },
]

export function AgentsPage() {
  return (
    <DocumentsShell
      title="Agents"
      description="Agents are the assistants that read your documents and answer questions about them."
    >
      <Box
        component="ul"
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, minmax(0, 1fr))',
          },
          gap: 3,
          m: 0,
          p: 0,
          listStyle: 'none',
        }}
      >
        {agents.map((agent) => (
          <li key={agent.id}>
            <AgentCard agent={agent} />
          </li>
        ))}
      </Box>
    </DocumentsShell>
  )
}
