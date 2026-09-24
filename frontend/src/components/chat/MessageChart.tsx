import { Box, Stack, Typography } from '@mui/material'
import { ArrowDownwardRounded, ArrowUpwardRounded } from '@mui/icons-material'
import { BarChart, LineChart, PieChart } from '@mui/x-charts'
import type { Theme } from '@mui/material/styles'
import { useColorMode } from '../../lib/color-mode-context'
import { useEnterMotion } from '../../lib/motion'
import { chartColors, radii, textAlpha } from '../../theme'
import type {
  ChatChart,
  ChatChartKpiItem,
  ChatChartSlice,
} from '../../lib/chat-charts'

/**
 * Charts in one reply mount together when the stream flushes, so the entrance
 * is staggered by position: each block follows the one above it instead of
 * the whole dashboard appearing in a single frame.
 */
const BLOCK_STAGGER_MS = 90
/** Tiles inside a KPI block cascade a little faster than whole blocks. */
const TILE_STAGGER_MS = 55
const ENTER_DURATION_MS = 420

const numberFormat = new Intl.NumberFormat('en-US')

const chartSx = {
  '& text': { fontFamily: 'inherit' },
  '& .MuiChartsAxis-tickLabel': {
    fill: (theme: Theme) => theme.palette.text.secondary,
    fontSize: 11,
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

const cardSx = {
  p: 1.5,
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: `${radii.control}px`,
  backgroundColor: 'background.paper',
} as const

/** Compact heading, small enough to live inside an assistant bubble. */
function ChartHeading({
  title,
  subtitle,
}: {
  title?: string | undefined
  subtitle?: string | undefined
}) {
  if (!title) return null
  return (
    <Box>
      <Typography
        component="p"
        sx={{ fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.35 }}
      >
        {title}
      </Typography>
      {subtitle && (
        <Typography
          variant="caption"
          component="p"
          sx={{ color: 'text.secondary' }}
        >
          {subtitle}
        </Typography>
      )}
    </Box>
  )
}

function KpiTile({
  item,
  index,
}: {
  item: ChatChartKpiItem
  index: number
}) {
  const ref = useEnterMotion<HTMLDivElement>({
    delay: index * TILE_STAGGER_MS,
    x: 0,
    y: 8,
    duration: ENTER_DURATION_MS,
  })
  const up = (item.delta ?? 0) > 0
  const positiveIsGood = item.positiveIsGood ?? true
  const good = positiveIsGood ? up : !up
  const hasDelta = typeof item.delta === 'number' && item.delta !== 0
  const deltaText = hasDelta
    ? `${up ? '+' : ''}${item.delta}${item.deltaUnit ?? ''}`
    : null

  return (
    <Box ref={ref} sx={{ ...cardSx, p: 1.5 }}>
      <Typography
        variant="caption"
        component="p"
        sx={{ color: 'text.secondary', fontWeight: 500 }}
      >
        {item.label}
      </Typography>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline' }}>
        <Typography
          component="p"
          sx={{
            fontSize: '1.25rem',
            fontWeight: 600,
            lineHeight: 1.2,
            letterSpacing: '-0.02em',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {item.value}
        </Typography>
        {deltaText && (
          <Stack
            direction="row"
            spacing={0.25}
            sx={{
              alignItems: 'center',
              color: good ? 'success.main' : 'error.main',
            }}
          >
            {up ? (
              <ArrowUpwardRounded sx={{ fontSize: 14 }} />
            ) : (
              <ArrowDownwardRounded sx={{ fontSize: 14 }} />
            )}
            <Typography
              variant="caption"
              sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}
            >
              {deltaText}
            </Typography>
          </Stack>
        )}
      </Stack>
    </Box>
  )
}

function PieLegend({
  slices,
  total,
  colors,
}: {
  slices: readonly ChatChartSlice[]
  total: number
  colors: readonly string[]
}) {
  return (
    <Stack spacing={0.75} sx={{ mt: 1.5 }}>
      {slices.map((slice, index) => (
        <Stack
          key={slice.label}
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center' }}
        >
          <Box
            aria-hidden="true"
            sx={{
              width: 8,
              height: 8,
              flexShrink: 0,
              borderRadius: '50%',
              backgroundColor: colors[index % colors.length],
            }}
          />
          <Typography variant="caption" sx={{ flex: 1 }}>
            {slice.label}
          </Typography>
          <Typography
            variant="caption"
            sx={{
              color: 'text.secondary',
              fontWeight: 500,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {total > 0 ? Math.round((slice.value / total) * 100) : 0}%
          </Typography>
        </Stack>
      ))}
    </Stack>
  )
}

/**
 * Chart attached to an assistant reply. The visual language copies the
 * Analytics page — same palette, axis styling and legend pattern — but each
 * block is compact enough for a chat bubble.
 */
export function MessageChart({
  chart,
  index = 0,
}: {
  chart: ChatChart
  /** Position of the block in the reply, used to stagger the entrance. */
  index?: number
}) {
  const { mode } = useColorMode()
  const colors = chartColors[mode]
  const ref = useEnterMotion<HTMLDivElement>({
    delay: index * BLOCK_STAGGER_MS,
    x: 0,
    y: 10,
    duration: ENTER_DURATION_MS,
  })

  if (chart.kind === 'kpi') {
    return (
      <Box ref={ref} sx={{ mt: 1.5 }}>
        <ChartHeading title={chart.title} />
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
            },
            gap: 1,
            mt: chart.title ? 1 : 0,
          }}
        >
          {chart.items.map((item, itemIndex) => (
            <KpiTile key={item.label} item={item} index={itemIndex} />
          ))}
        </Box>
      </Box>
    )
  }

  if (chart.kind === 'pie') {
    const total = chart.slices.reduce((sum, slice) => sum + slice.value, 0)
    return (
      <Box ref={ref} sx={{ ...cardSx, mt: 1.5 }}>
        <ChartHeading title={chart.title} subtitle={chart.subtitle} />
        <Box
          role="img"
          aria-label={`Donut chart of ${chart.title.toLowerCase()}`}
          sx={{ mt: 1, ...chartSx }}
        >
          <PieChart
            height={168}
            series={[
              {
                innerRadius: 42,
                paddingAngle: 2,
                cornerRadius: radii.subtle,
                data: chart.slices.map((slice, index) => ({
                  id: slice.label,
                  value: slice.value,
                  label: slice.label,
                  color: colors[index % colors.length],
                })),
              },
            ]}
            hideLegend
          />
        </Box>
        <PieLegend slices={chart.slices} total={total} colors={colors} />
      </Box>
    )
  }

  const labels = chart.labels
  const series = chart.series.map((item, index) => ({
    label: item.label,
    data: item.values,
    color: colors[index % colors.length],
  }))
  const isLine = chart.kind === 'line'
  const chartLabel = `${isLine ? 'Line' : 'Bar'} chart of ${chart.title.toLowerCase()}`

  return (
    <Box ref={ref} sx={{ ...cardSx, mt: 1.5 }}>
      <ChartHeading title={chart.title} subtitle={chart.subtitle} />
      <Box role="img" aria-label={chartLabel} sx={{ mt: 1, ...chartSx }}>
        {isLine ? (
          <LineChart
            height={200}
            xAxis={[{ scaleType: 'point', data: labels }]}
            yAxis={[{ width: 36, valueFormatter: (value: number) => numberFormat.format(value) }]}
            series={series.map((item) => ({
              ...item,
              area: chart.series.length === 1,
              showMark: false,
              curve: 'monotoneX' as const,
            }))}
            grid={{ horizontal: true }}
            hideLegend={chart.series.length === 1}
            margin={{ top: 8, right: 16, bottom: 24, left: 0 }}
          />
        ) : (
          <BarChart
            height={210}
            borderRadius={radii.subtle}
            xAxis={[{ scaleType: 'band', data: labels }]}
            yAxis={[{ width: 36 }]}
            series={series}
            grid={{ horizontal: true }}
            hideLegend={chart.series.length === 1}
            margin={{ top: 8, right: 16, bottom: 24, left: 0 }}
          />
        )}
      </Box>
    </Box>
  )
}
