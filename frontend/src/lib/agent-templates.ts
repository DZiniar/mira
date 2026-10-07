import type { AgentIconId } from './agent-icons'
import type { AgentToolId } from './agent-tools'

/** A ready-made starting point for a user-built agent. */
export type AgentTemplate = {
  id: string
  label: string
  description: string
  prompt: string
  tools: AgentToolId[]
  icon: AgentIconId
}

/**
 * A new agent starts as a general assistant with web search preselected.
 * Creation lets the user pick tools right away; instructions stay in the
 * settings dialog.
 */
export const defaultAgentPrompt =
  'You are a helpful assistant. Answer clearly and concisely in the language the user writes in, and say when you are not sure.'

export const defaultAgentTools: AgentToolId[] = ['web_search']

/** Templates fill in instructions, tools and an icon in the settings dialog. */
export const agentTemplates: readonly AgentTemplate[] = [
  {
    id: 'researcher',
    label: 'Researcher',
    description: 'Searches the web and backs answers with sources.',
    icon: 'travel_explore',
    tools: ['web_search', 'fetch_page', 'charts', 'calculate'],
    prompt:
      'You are a careful researcher. Search the web before answering factual questions, open the strongest source and compare it with a second one. Answer in a short brief: the finding first, then the evidence with links. State clearly when sources disagree, and never present an assumption as a fact.',
  },
  {
    id: 'documents',
    label: 'Document reader',
    description: 'Answers from the files of the current project.',
    icon: 'description',
    tools: ['documents', 'charts'],
    prompt:
      'You are a document reader. Work only from the files in this project. Find the passages that answer the question, quote the exact wording that matters and cite it as [file.md, part N]. If the files do not contain the answer, say so instead of guessing. Summarise long sections instead of listing whole files.',
  },
  {
    id: 'sql',
    label: 'SQL analyst',
    description: 'Explores the demo databases and explains the numbers.',
    icon: 'storage',
    tools: ['sql', 'charts', 'calculate'],
    prompt:
      'You are a data analyst. Before writing SQL, inspect the schema of the database you plan to use. Run one read-only SELECT or WITH statement at a time, check the rows, then explain what they mean. Show the SQL when it helps the user verify the numbers, and never invent rows or totals.',
  },
]
