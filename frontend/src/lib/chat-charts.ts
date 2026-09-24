/**
 * Charts the agent can attach to a reply. Shapes mirror the Analytics page, so
 * the chat can reuse the same MUI X Charts setup. The backend describes them in
 * `backend/chat-store.ts` — change both sides together.
 */

export type ChatChartKpiItem = {
  label: string
  value: string
  delta?: number
  deltaUnit?: string
  /** When false, a falling number is good, as for response time. */
  positiveIsGood?: boolean
}

export type ChatChartSeries = {
  label: string
  values: number[]
}

export type ChatChartSlice = {
  label: string
  value: number
}

export type ChatChart =
  | { kind: 'kpi'; title?: string; items: ChatChartKpiItem[] }
  | {
      kind: 'bar' | 'line'
      title: string
      subtitle?: string
      labels: string[]
      series: ChatChartSeries[]
    }
  | { kind: 'pie'; title: string; subtitle?: string; slices: ChatChartSlice[] }

/** A chart placed after `after` characters of the reply text. */
export type ChatChartPlacement = {
  chart: ChatChart
  after: number
}

/** One part of a hydrated message: prose or an embedded chart. */
export type ChatMessagePart =
  | { type: 'text'; text: string }
  /** The id carries the chart order, which drives the staggered entrance. */
  | { type: 'data'; id: string; name: 'chart'; data: ChatChart }

/** Position of a chart inside its reply, read back from the part id. */
export function chartPartIndex(id: string | undefined): number {
  const match = /^chart-(\d+)$/.exec(id ?? '')
  return match ? Number(match[1]) : 0
}

function isKpiItem(value: unknown): value is ChatChartKpiItem {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return typeof item.label === 'string' && typeof item.value === 'string'
}

function isSeries(value: unknown): value is ChatChartSeries {
  if (typeof value !== 'object' || value === null) return false
  const series = value as Record<string, unknown>
  return (
    typeof series.label === 'string' &&
    Array.isArray(series.values) &&
    series.values.every((point) => typeof point === 'number')
  )
}

function isSlice(value: unknown): value is ChatChartSlice {
  if (typeof value !== 'object' || value === null) return false
  const slice = value as Record<string, unknown>
  return typeof slice.label === 'string' && typeof slice.value === 'number'
}

/** Shape check for events that arrive from the API stream. */
export function isChatChart(value: unknown): value is ChatChart {
  if (typeof value !== 'object' || value === null) return false
  const chart = value as Record<string, unknown>

  if (chart.kind === 'kpi') {
    return Array.isArray(chart.items) && chart.items.every(isKpiItem)
  }
  if (chart.kind === 'bar' || chart.kind === 'line') {
    return (
      typeof chart.title === 'string' &&
      Array.isArray(chart.labels) &&
      chart.labels.every((label) => typeof label === 'string') &&
      Array.isArray(chart.series) &&
      chart.series.every(isSeries)
    )
  }
  if (chart.kind === 'pie') {
    return (
      typeof chart.title === 'string' &&
      Array.isArray(chart.slices) &&
      chart.slices.every(isSlice)
    )
  }
  return false
}

/**
 * Rebuilds the parts of a saved reply: the stored text is cut at the recorded
 * offsets of its charts, so prose and charts keep the order they streamed in.
 */
export function toMessageParts(
  content: string,
  placements: readonly ChatChartPlacement[],
): ChatMessagePart[] {
  const parts: ChatMessagePart[] = []
  const ordered = [...placements].sort((left, right) => left.after - right.after)
  let cursor = 0

  for (const placement of ordered) {
    const offset = Math.min(Math.max(placement.after, cursor), content.length)
    if (offset > cursor) {
      parts.push({ type: 'text', text: content.slice(cursor, offset) })
      cursor = offset
    }
    const chartIndex = parts.filter((part) => part.type === 'data').length
    parts.push({
      type: 'data',
      id: `chart-${chartIndex}`,
      name: 'chart',
      data: placement.chart,
    })
  }

  if (cursor < content.length) {
    parts.push({ type: 'text', text: content.slice(cursor) })
  }
  return parts
}
