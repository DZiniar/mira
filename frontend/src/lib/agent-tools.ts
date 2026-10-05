import type { SvgIconComponent } from '@mui/icons-material'
import {
  CalculateOutlined,
  DescriptionOutlined,
  InsertChartOutlined,
  LanguageOutlined,
  StorageOutlined,
  TravelExploreOutlined,
} from '@mui/icons-material'

/**
 * Tools a user-built agent may choose. The ids mirror the allowlist in
 * `agent-service/mira_agent/agents.py`; change both sides together. The client
 * only ever sends an id, never a function name or schema.
 */
export const agentToolIds = [
  'web_search',
  'fetch_page',
  'calculate',
  'charts',
  'sql',
  'documents',
] as const

export type AgentToolId = (typeof agentToolIds)[number]

export type AgentToolMeta = {
  id: AgentToolId
  label: string
  description: string
  icon: SvgIconComponent
  /** Short note shown on the tool card, e.g. an extra requirement. */
  note?: string
}

export const agentTools: readonly AgentToolMeta[] = [
  {
    id: 'web_search',
    label: 'Web search',
    description: 'Searches the web for current facts, news and prices.',
    icon: TravelExploreOutlined,
  },
  {
    id: 'fetch_page',
    label: 'Page fetch',
    description: 'Opens a result and reads the page before answering.',
    icon: LanguageOutlined,
  },
  {
    id: 'calculate',
    label: 'Calculator',
    description: 'Computes arithmetic, percentages and conversions exactly.',
    icon: CalculateOutlined,
  },
  {
    id: 'charts',
    label: 'Charts',
    description: 'Draws KPI tiles, bar, line and pie charts in the reply.',
    icon: InsertChartOutlined,
  },
  {
    id: 'sql',
    label: 'SQL query',
    description: 'Queries the bundled demo databases, read-only.',
    icon: StorageOutlined,
    note: 'Read-only demo databases',
  },
  {
    id: 'documents',
    label: 'Project documents',
    description: 'Searches and cites the files uploaded to a project.',
    icon: DescriptionOutlined,
    note: 'Requires a project',
  },
]

export function agentTool(id: AgentToolId): AgentToolMeta {
  return agentTools.find((tool) => tool.id === id) ?? agentTools[0]
}
