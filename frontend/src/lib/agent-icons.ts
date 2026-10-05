import type { SvgIconComponent } from '@mui/icons-material'
import {
  CalculateOutlined,
  CampaignOutlined,
  CodeOutlined,
  DescriptionOutlined,
  InsightsOutlined,
  SchoolOutlined,
  ScienceOutlined,
  SmartToyOutlined,
  StorageOutlined,
  SupportAgentOutlined,
  TranslateOutlined,
  TravelExploreOutlined,
} from '@mui/icons-material'

/** Icon choices for a user-built agent; ids are stored in SQLite. */
export const agentIconIds = [
  'smart_toy',
  'insights',
  'description',
  'storage',
  'science',
  'code',
  'translate',
  'travel_explore',
  'calculate',
  'support_agent',
  'school',
  'campaign',
] as const

export type AgentIconId = (typeof agentIconIds)[number]

export type AgentIconOption = {
  id: AgentIconId
  label: string
  Icon: SvgIconComponent
}

export const agentIconOptions: readonly AgentIconOption[] = [
  { id: 'smart_toy', label: 'Assistant', Icon: SmartToyOutlined },
  { id: 'insights', label: 'Insights', Icon: InsightsOutlined },
  { id: 'description', label: 'Documents', Icon: DescriptionOutlined },
  { id: 'storage', label: 'Database', Icon: StorageOutlined },
  { id: 'science', label: 'Research', Icon: ScienceOutlined },
  { id: 'code', label: 'Code', Icon: CodeOutlined },
  { id: 'translate', label: 'Language', Icon: TranslateOutlined },
  { id: 'travel_explore', label: 'Web', Icon: TravelExploreOutlined },
  { id: 'calculate', label: 'Math', Icon: CalculateOutlined },
  { id: 'support_agent', label: 'Support', Icon: SupportAgentOutlined },
  { id: 'school', label: 'Learning', Icon: SchoolOutlined },
  { id: 'campaign', label: 'Marketing', Icon: CampaignOutlined },
]

export function agentIcon(id: string | null | undefined): SvgIconComponent {
  return (
    agentIconOptions.find((option) => option.id === id)?.Icon ??
    SmartToyOutlined
  )
}
