import { Box } from '@mui/material'
import {
  CalculateOutlined,
  DescriptionOutlined,
  DifferenceOutlined,
  FindInPageOutlined,
  FormatQuoteOutlined,
  InsightsOutlined,
  InsertChartOutlined,
  LanguageOutlined,
  LockOutlined,
  MenuBookOutlined,
  StorageOutlined,
  SummarizeOutlined,
  TableChartOutlined,
  TableRowsOutlined,
  TravelExploreOutlined,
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
      'Researches a question across the web, then turns the findings into a short answer with charts.',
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
      'Reads the documents you upload to a project: finds the right passages, summarises long files and answers with citations.',
    icon: <DescriptionOutlined />,
    tools: [
      { name: 'Document search', icon: <FindInPageOutlined /> },
      { name: 'Read document', icon: <MenuBookOutlined /> },
      { name: 'Summarize', icon: <SummarizeOutlined /> },
      { name: 'Cite sources', icon: <FormatQuoteOutlined /> },
      { name: 'Compare documents', icon: <DifferenceOutlined /> },
    ],
  },
  {
    id: 'database',
    name: agentNames.database,
    description:
      'Answers questions from three bundled SQLite databases — recruiting, commerce and support. Reads schemas, runs read-only SQL and turns the results into charts, with no web access.',
    icon: <StorageOutlined />,
    tools: [
      { name: 'SQL query', icon: <StorageOutlined /> },
      { name: 'Table schema', icon: <TableChartOutlined /> },
      { name: 'Database list', icon: <TableRowsOutlined /> },
      { name: 'Charts', icon: <InsertChartOutlined /> },
      { name: 'Read-only', icon: <LockOutlined /> },
    ],
  },
]

export function AgentsPage() {
  return (
    <DocumentsShell
      overline="Marketplace"
      title="Agent marketplace"
      description="Ready-made agents for research, documents and database work. Pick one to see what it can do."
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
