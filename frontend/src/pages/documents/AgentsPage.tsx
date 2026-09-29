import { Box } from '@mui/material'
import {
  AccountTreeOutlined,
  BugReportOutlined,
  CalculateOutlined,
  DescriptionOutlined,
  InsightsOutlined,
  InsertChartOutlined,
  LanguageOutlined,
  ReceiptLongOutlined,
  SearchOutlined,
  StorageOutlined,
  TableChartOutlined,
  TableRowsOutlined,
  TimelineOutlined,
  TravelExploreOutlined,
  TroubleshootOutlined,
} from '@mui/icons-material'
import { DocumentsShell } from '../../components/documents/DocumentsShell'
import {
  AgentCard,
  type AgentSummary,
} from '../../components/documents/AgentCard'
import { agentNames } from '../../lib/agents'

const agents: AgentSummary[] = [
  {
    id: 'analyst',
    name: agentNames.analyst,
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
    id: 'logs',
    name: agentNames.logs,
    description:
      'Follows an incident through application logs: finds matching entries, pulls the surrounding context and groups repeating errors.',
    icon: <TroubleshootOutlined />,
    tools: [
      { name: 'Log search', icon: <SearchOutlined /> },
      { name: 'Log context', icon: <ReceiptLongOutlined /> },
      { name: 'Trace lookup', icon: <TimelineOutlined /> },
      { name: 'Error grouping', icon: <BugReportOutlined /> },
    ],
  },
  {
    id: 'database',
    name: agentNames.database,
    description:
      'Answers questions from the production database: reads the schema, runs read-only SQL and explains slow queries.',
    icon: <StorageOutlined />,
    tools: [
      { name: 'SQL query', icon: <StorageOutlined /> },
      { name: 'Table schema', icon: <TableChartOutlined /> },
      { name: 'Explain plan', icon: <AccountTreeOutlined /> },
      { name: 'Sample rows', icon: <TableRowsOutlined /> },
    ],
  },
]

export function AgentsPage() {
  return (
    <DocumentsShell
      overline="Marketplace"
      title="Agent marketplace"
      description="Ready-made agents for research, log investigation and database work. Pick one to see what it can do."
      maxWidth="lg"
    >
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
        {agents.map((agent) => (
          <li key={agent.id}>
            <AgentCard agent={agent} />
          </li>
        ))}
      </Box>
    </DocumentsShell>
  )
}
