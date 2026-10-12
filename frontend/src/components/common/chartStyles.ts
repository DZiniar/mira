import type { Theme } from '@mui/material/styles'
import { radii, textAlpha } from '../../theme'

/**
 * Shared styling for every MUI X chart. Tick labels follow the type, grid
 * lines stay faint, and the tooltip uses the same border and radius as a card.
 */
export function chartStyles(tickFontSize = 12) {
  return {
    '& text': { fontFamily: 'inherit' },
    '& .MuiChartsAxis-tickLabel': {
      fill: (theme: Theme) => theme.palette.text.secondary,
      fontSize: tickFontSize,
    },
    '& .MuiChartsAxis-line, & .MuiChartsAxis-tick': {
      stroke: (theme: Theme) => textAlpha(theme.palette.mode, 0.18),
    },
    '& .MuiChartsGrid-line': {
      stroke: (theme: Theme) => textAlpha(theme.palette.mode, 0.08),
    },
    '& .MuiChartsTooltip-paper': {
      borderRadius: `${radii.control}px`,
      border: '1px solid',
      borderColor: 'divider',
    },
  } as const
}

/** Pages use 12 px ticks; a chart inside a reply is compact and uses 11 px. */
export const chartSx = chartStyles()
export const compactChartSx = chartStyles(11)

/** The standard heights, so a bar chart is the same height on every page. */
export const chartHeights = {
  bar: 300,
  line: 260,
  pie: 200,
} as const

/** Charts that sit side by side: eight columns of data, four of summary. */
export const chartGrid = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', lg: 'repeat(12, 1fr)' },
  gap: 3,
} as const
