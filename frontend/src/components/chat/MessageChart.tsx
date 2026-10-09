import { Box, Stack, Typography } from '@mui/material'
import { ArrowDownwardRounded, ArrowUpwardRounded } from '@mui/icons-material'
import { BarChart, LineChart, PieChart } from '@mui/x-charts'
import type { Theme } from '@mui/material/styles'
import { useColorMode } from '../../lib/color-mode-context'
import { formatNumber } from '../../lib/format'
import {
  durations,
  prefersReducedMotion,
  useEnterMotion,
} from '../../lib/motion'
import { chartColors, radii, textAlpha } from '../../theme'
import { SurfaceCard } from '../common/SurfaceCard'
import type {
  ChatChart,
  ChatChartKpiItem,
  ChatChartSlice,
} from '../../lib/chat-charts'

/** Cells inside a KPI row cascade a little faster than whole blocks. */
const CELL_STAGGER_MS = 60
const ENTER_DURATION_MS = durations.enter

/** A chart sits inside a reply, so it keeps the compact radius and no shadow. */
const chartCardSx = {
  p: 1.25,
  borderRadius: `${radii.control}px`,
  boxShadow: 'none',
} as const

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
        sx={{ typography: 'caption', fontWeight: 600, lineHeight: 1.35 }}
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

/** One KPI cell: no card of its own, so the row stays a single compact strip. */
function KpiCell({
  item,
  index,
  animate,
}: {
  item: ChatChartKpiItem
  index: number
  animate: boolean
}) {
  const ref = useEnterMotion<HTMLDivElement>({
    delay: index * CELL_STAGGER_MS,
    x: 0,
    y: 6,
    duration: ENTER_DURATION_MS,
    enabled: animate,
  })
  const up = (item.delta ?? 0) > 0
  const positiveIsGood = item.positiveIsGood ?? true
  const good = positiveIsGood ? up : !up
  const hasDelta = typeof item.delta === 'number' && item.delta !== 0
  const deltaText = hasDelta
    ? `${up ? '+' : ''}${item.delta}${item.deltaUnit ?? ''}`
    : null

  return (
    <Box ref={ref} sx={{ minWidth: 0 }}>
      <Typography
        variant="caption"
        component="p"
        noWrap
        title={item.label}
        sx={{
          color: 'text.secondary',
          fontWeight: 500,
          lineHeight: 1.3,
        }}
      >
        {item.label}
      </Typography>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'baseline' }}>
        <Typography
          component="p"
          sx={{
            fontSize: '1.0625rem',
            fontWeight: 600,
            lineHeight: 1.25,
            letterSpacing: '-0.02em',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {item.value}
        </Typography>
        {deltaText && (
          <Typography
            variant="caption"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.125,
              color: good ? 'success.main' : 'error.main',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {up ? (
              <ArrowUpwardRounded sx={{ fontSize: 12 }} />
            ) : (
              <ArrowDownwardRounded sx={{ fontSize: 12 }} />
            )}
            {deltaText}
          </Typography>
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
    <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
      {slices.map((slice, index) => (
        <Stack
          key={slice.label}
          direction="row"
          spacing={0.75}
          sx={{ alignItems: 'center' }}
        >
          <Box
            aria-hidden="true"
            sx={{
              width: 7,
              height: 7,
              flexShrink: 0,
              borderRadius: '50%',
              backgroundColor: colors[index % colors.length],
            }}
          />
          <Typography variant="caption" sx={{ flex: 1, minWidth: 0 }} noWrap>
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
  animate = false,
}: {
  chart: ChatChart
  /** True only for a block that arrived with the live stream. */
  animate?: boolean
}) {
  const { mode } = useColorMode()
  const colors = chartColors[mode]
  const ref = useEnterMotion<HTMLDivElement>({
    x: 0,
    y: 8,
    duration: ENTER_DURATION_MS,
    enabled: animate,
  })

  if (chart.kind === 'kpi') {
    return (
      <SurfaceCard ref={ref} sx={{ ...chartCardSx, mt: 1 }}>
        <ChartHeading title={chart.title} />
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              sm: `repeat(${Math.min(chart.items.length, 4)}, minmax(0, 1fr))`,
            },
            columnGap: 2,
            rowGap: 1,
            mt: chart.title ? 1 : 0,
          }}
        >
          {chart.items.map((item, cellIndex) => (
            <KpiCell
              key={item.label}
              item={item}
              index={cellIndex}
              animate={animate}
            />
          ))}
        </Box>
      </SurfaceCard>
    )
  }

  if (chart.kind === 'pie') {
    const total = chart.slices.reduce((sum, slice) => sum + slice.value, 0)
    return (
      <SurfaceCard ref={ref} sx={{ ...chartCardSx, mt: 1 }}>
        <ChartHeading title={chart.title} subtitle={chart.subtitle} />
        {/* Donut and legend share a row on wide bubbles, so the block stays low. */}
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={{ xs: 1, sm: 2 }}
          sx={{
            alignItems: { xs: 'stretch', sm: 'center' },
            mt: chart.title ? 0.5 : 0,
          }}
        >
          <Box
            role="img"
            aria-label={`Donut chart of ${chart.title.toLowerCase()}`}
            sx={{
              width: { xs: '100%', sm: 148 },
              flexShrink: 0,
              ...chartSx,
            }}
          >
            <PieChart
              skipAnimation={prefersReducedMotion()}
              height={132}
              series={[
                {
                  innerRadius: 34,
                  paddingAngle: 2,
                  cornerRadius: radii.subtle,
                  data: chart.slices.map((slice, sliceIndex) => ({
                    id: slice.label,
                    value: slice.value,
                    label: slice.label,
                    color: colors[sliceIndex % colors.length],
                  })),
                },
              ]}
              hideLegend
            />
          </Box>
          <PieLegend slices={chart.slices} total={total} colors={colors} />
        </Stack>
      </SurfaceCard>
    )
  }

  const labels = chart.labels
  const series = chart.series.map((item, seriesIndex) => ({
    label: item.label,
    data: item.values,
    color: colors[seriesIndex % colors.length],
  }))
  const isLine = chart.kind === 'line'
  const chartLabel = `${isLine ? 'Line' : 'Bar'} chart of ${chart.title.toLowerCase()}`

  return (
    <SurfaceCard ref={ref} sx={{ ...chartCardSx, mt: 1 }}>
      <ChartHeading title={chart.title} subtitle={chart.subtitle} />
      <Box role="img" aria-label={chartLabel} sx={{ mt: 0.5, ...chartSx }}>
        {isLine ? (
          <LineChart
            skipAnimation={prefersReducedMotion()}
            height={136}
            xAxis={[{ scaleType: 'point', data: labels }]}
            yAxis={[
              {
                width: 32,
                valueFormatter: (value: number) => formatNumber(value),
              },
            ]}
            series={series.map((item) => ({
              ...item,
              area: chart.series.length === 1,
              showMark: false,
              curve: 'monotoneX' as const,
            }))}
            grid={{ horizontal: true }}
            hideLegend={chart.series.length === 1}
            margin={{ top: 4, right: 12, bottom: 20, left: 0 }}
          />
        ) : (
          <BarChart
            skipAnimation={prefersReducedMotion()}
            height={144}
            borderRadius={radii.subtle}
            xAxis={[{ scaleType: 'band', data: labels }]}
            yAxis={[{ width: 32 }]}
            series={series}
            grid={{ horizontal: true }}
            hideLegend={chart.series.length === 1}
            margin={{ top: 4, right: 12, bottom: 20, left: 0 }}
          />
        )}
      </Box>
    </SurfaceCard>
  )
}
