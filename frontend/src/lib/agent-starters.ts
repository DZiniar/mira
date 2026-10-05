import type { SvgIconComponent } from '@mui/icons-material'
import {
  BarChartOutlined,
  CompareArrowsRounded,
  DifferenceOutlined,
  FindInPageOutlined,
  FormatQuoteOutlined,
  InsightsOutlined,
  InsertChartOutlined,
  LanguageOutlined,
  MailOutlineRounded,
  QueryStatsOutlined,
  StorageOutlined,
  SummarizeOutlined,
  TaskAltOutlined,
  TodayRounded,
  TravelExploreOutlined,
} from '@mui/icons-material'

/**
 * One tappable suggestion in the empty thread. The label is the advertisement
 * (a few words), the prompt is what actually reaches the agent and names the
 * tools it should use.
 */
export type StarterPrompt = {
  icon: SvgIconComponent
  label: string
  prompt: string
}

/** Research Analyst: web search, page fetch, cited sources and charts. */
const analystStarters: readonly StarterPrompt[] = [
  {
    icon: TravelExploreOutlined,
    label: 'Search the news',
    prompt:
      'Search the web for the biggest AI releases this week, open the most useful source and summarize it with links to the sources.',
  },
  {
    icon: LanguageOutlined,
    label: 'Check live prices',
    prompt:
      'Find the current price of a 1 TB portable SSD at two retailers, fetch both pages and compare the offers.',
  },
  {
    icon: InsertChartOutlined,
    label: 'Chart a market',
    prompt:
      'Research the global electric car market by region and chart the latest sales split as a pie chart.',
  },
  {
    icon: FormatQuoteOutlined,
    label: 'Verify a fact',
    prompt:
      'Fact-check this claim and cite the sources: the Eiffel Tower grows about 15 cm taller in summer.',
  },
]

/** Database Investigator: catalogue, schema, read-only SQL and charts. */
const databaseStarters: readonly StarterPrompt[] = [
  {
    icon: StorageOutlined,
    label: 'Explore a database',
    prompt:
      'List the demo databases, describe the schema of the commerce database, then chart its orders by status.',
  },
  {
    icon: QueryStatsOutlined,
    label: 'Revenue breakdown',
    prompt:
      'Query the commerce database and show revenue by product category as a pie chart. Include the SQL you ran.',
  },
  {
    icon: BarChartOutlined,
    label: 'Hiring funnel',
    prompt:
      'Use the recruiting database to chart how many applications reach each stage, and explain the biggest drop-off.',
  },
  {
    icon: InsightsOutlined,
    label: 'Support trends',
    prompt:
      'Query the support database and show the top ticket topics over time as a line chart.',
  },
]

/** Document Analyst: file list, passage search, reading parts and citations. */
const documentStarters: readonly StarterPrompt[] = [
  {
    icon: SummarizeOutlined,
    label: 'Summarize a file',
    prompt:
      'List the documents in this project, then summarize the most important one with citations by document and part.',
  },
  {
    icon: FindInPageOutlined,
    label: 'Find a passage',
    prompt:
      'Search the documents for refunds and quote the exact wording with the document and part.',
  },
  {
    icon: DifferenceOutlined,
    label: 'Compare documents',
    prompt:
      'Compare the main documents in this project: where do they agree, and where do they differ?',
  },
  {
    icon: TaskAltOutlined,
    label: 'Extract action items',
    prompt:
      'Scan the documents for deadlines and action items and list them with citations.',
  },
]

/** Mira without a marketplace agent: general chat, no named tool set. */
const generalStarters: readonly StarterPrompt[] = [
  {
    icon: TodayRounded,
    label: 'Plan my week',
    prompt: 'Help me plan my week and pick the top three priorities.',
  },
  {
    icon: MailOutlineRounded,
    label: 'Draft an email',
    prompt: 'Draft a friendly follow-up email to a client.',
  },
  {
    icon: CompareArrowsRounded,
    label: 'Compare options',
    prompt: 'Compare two options for me and recommend one.',
  },
  {
    icon: InsightsOutlined,
    label: 'Chart activity',
    prompt: 'Show the workspace activity for the last 30 days as charts.',
  },
]

/**
 * Suggestions for the empty thread of the selected agent. Every agent gets its
 * own four, so opening it from the marketplace shows what it can do; saved
 * threads pass their stored id, and a plain new chat keeps the general set.
 */
export function starterPromptsFor(
  agentId: string | null | undefined,
): readonly StarterPrompt[] {
  switch (agentId) {
    case 'analyst':
    // Planner ran on the same web profile; old threads keep sensible starters.
    case 'planner':
      return analystStarters
    case 'database':
      return databaseStarters
    case 'documents':
      return documentStarters
    default:
      return generalStarters
  }
}

/** Starter prompts written by the user who built the agent. */
export function startersForCustomAgent(
  strings: readonly string[],
): StarterPrompt[] {
  const prompts = strings.map((text) => text.trim()).filter(Boolean)
  const icons = [
    TodayRounded,
    MailOutlineRounded,
    CompareArrowsRounded,
    InsightsOutlined,
  ] as const
  return prompts.map((text, index) => ({
    icon: icons[index % icons.length],
    label: text,
    prompt: text,
  }))
}
