import { useState, type ReactNode } from 'react'
import {
  Box,
  Chip,
  Container,
  LinearProgress,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import {
  ArrowDownwardRounded,
  ArrowUpwardRounded,
  ChatBubbleOutlined,
  ForumOutlined,
  NotesRounded,
  TimerOutlined,
} from '@mui/icons-material'
import { BarChart, LineChart, PieChart } from '@mui/x-charts'
import type { Theme } from '@mui/material/styles'
import { alpha } from '@mui/material/styles'
import { useColorMode } from '../lib/color-mode-context'
import {
  accentAlpha,
  cardShadow,
  chartColors,
  radii,
  textAlpha,
} from '../theme'
import {
  usageDatasets,
  usagePeriods,
  type UsagePeriod,
} from '../lib/usage-demo'

const numberFormat = new Intl.NumberFormat('en-US')

const cardSx = {
  p: { xs: 3, md: 4 },
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: `${radii.surface}px`,
  backgroundColor: 'background.paper',
  boxShadow: (theme: Theme) => cardShadow(theme.palette.mode),
} as const

const chartSx = {
  '& text': { fontFamily: 'inherit' },
  '& .MuiChartsAxis-tickLabel': {
    fill: (theme: Theme) => theme.palette.text.secondary,
    fontSize: 12,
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

export function Analytics() {
  const [period, setPeriod] = useState<UsagePeriod>('90d')
  const { mode } = useColorMode()
  const series = chartColors[mode]
  const data = usageDatasets[period]
  const bucketLabel =
    data.bucket === 'day' ? 'day' : data.bucket === 'week' ? 'week' : 'month'
  const totalConversations = data.series.reduce(
    (sum, point) => sum + point.conversations,
    0,
  )
  const totalMessages = data.series.reduce(
    (sum, point) => sum + point.messages,
    0,
  )
  const peakPoint = data.series.reduce(
    (peak, point) => (point.conversations > peak.conversations ? point : peak),
    data.series[0],
  )

  return (
    <Container
      maxWidth="lg"
      component="main"
      sx={{ flex: 1, py: { xs: 3, md: 4 } }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{
          alignItems: { xs: 'flex-start', sm: 'flex-end' },
          justifyContent: 'space-between',
          mb: { xs: 3, md: 4 },
        }}
      >
        <Box>
          <Typography variant="overline" sx={{ color: 'text.secondary' }}>
            Admin
          </Typography>
          <Typography variant="h3" component="h1" sx={{ mt: 0.5, mb: 1 }}>
            Analytics
          </Typography>
          <Typography
            variant="body2"
            component="p"
            sx={{ color: 'text.secondary', maxWidth: 520 }}
          >
            How conversations across the workspace grow over time: volume,
            message length, response time and the topics people bring.
          </Typography>
        </Box>

        <ToggleButtonGroup
          exclusive
          size="small"
          value={period}
          onChange={(_event, next: UsagePeriod | null) => {
            if (next) setPeriod(next)
          }}
          aria-label="Reporting period"
          sx={{
            flexShrink: 0,
            '& .MuiToggleButton-root': {
              minHeight: 44,
              minWidth: 88,
              px: 2,
              textTransform: 'none',
              fontWeight: 500,
              color: 'text.secondary',
              borderColor: 'divider',
              '&.Mui-selected': {
                color: 'text.primary',
                backgroundColor: (theme: Theme) =>
                  accentAlpha(theme.palette.mode, 0.08),
              },
              '&.Mui-selected:hover': {
                backgroundColor: (theme: Theme) =>
                  accentAlpha(theme.palette.mode, 0.12),
              },
            },
          }}
        >
          {usagePeriods.map((option) => (
            <ToggleButton key={option.value} value={option.value}>
              {option.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, 1fr)',
            lg: 'repeat(4, 1fr)',
          },
          gap: 3,
          mb: 3,
        }}
      >
        <StatCard
          icon={<ForumOutlined fontSize="small" />}
          label="Conversations"
          value={numberFormat.format(data.kpis.conversations)}
          delta={data.kpis.conversationsDelta}
          deltaUnit="%"
        />
        <StatCard
          icon={<ChatBubbleOutlined fontSize="small" />}
          label="Messages"
          value={numberFormat.format(data.kpis.messages)}
          delta={data.kpis.messagesDelta}
          deltaUnit="%"
        />
        <StatCard
          icon={<NotesRounded fontSize="small" />}
          label="Messages per conversation"
          value={data.kpis.avgLength.toFixed(1)}
          delta={data.kpis.avgLengthDelta}
          deltaUnit=" msgs"
        />
        <StatCard
          icon={<TimerOutlined fontSize="small" />}
          label="Avg. response time"
          value={`${data.kpis.responseTime.toFixed(1)}s`}
          delta={data.kpis.responseTimeDelta}
          deltaUnit=" s"
          positiveIsGood={false}
        />
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'repeat(12, 1fr)' },
          gap: 3,
          mb: 3,
        }}
      >
        <Paper
          elevation={0}
          sx={{ ...cardSx, gridColumn: { lg: 'span 8' }, minWidth: 0 }}
        >
          <ChartHeading
            title={`Conversations per ${bucketLabel}`}
            subtitle={`${numberFormat.format(totalConversations)} conversations in the last ${period.replace('d', ' days')}`}
          />
          <Box
            role="img"
            aria-label={`Bar chart of conversations per ${bucketLabel} for the selected period`}
            sx={{ mt: 2, ...chartSx }}
          >
            <BarChart
              height={330}
              borderRadius={radii.subtle}
              xAxis={[
                {
                  scaleType: 'band',
                  data: data.series.map((point) => point.label),
                },
              ]}
              yAxis={[{ width: 36 }]}
              series={[
                {
                  label: 'Conversations',
                  data: data.series.map((point) => point.conversations),
                  color: series[0],
                },
              ]}
              grid={{ horizontal: true }}
              hideLegend
              margin={{ top: 16, right: 16, bottom: 32, left: 0 }}
            />
          </Box>
          <Typography
            variant="caption"
            component="p"
            sx={{ color: 'text.secondary', mt: 1.5 }}
          >
            Busiest {bucketLabel}: {peakPoint.label} ·{' '}
            {numberFormat.format(peakPoint.conversations)} conversations
          </Typography>
        </Paper>

        <Paper elevation={0} sx={{ ...cardSx, gridColumn: { lg: 'span 4' } }}>
          <ChartHeading
            title="Conversations by topic"
            subtitle="Share of the selected period"
          />
          <Box
            role="img"
            aria-label="Donut chart of conversations grouped by topic"
            sx={{ mt: 1, ...chartSx }}
          >
            <PieChart
              height={200}
              series={[
                {
                  innerRadius: 52,
                  paddingAngle: 2,
                  cornerRadius: radii.subtle,
                  data: data.topics.map((topic, index) => ({
                    id: topic.label,
                    value: topic.value,
                    label: topic.label,
                    color: series[index % series.length],
                  })),
                },
              ]}
              hideLegend
            />
          </Box>
          <Stack spacing={1} sx={{ mt: 2 }}>
            {data.topics.map((topic, index) => (
              <Stack
                key={topic.label}
                direction="row"
                spacing={1}
                sx={{ alignItems: 'center' }}
              >
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    flexShrink: 0,
                    backgroundColor:
                      series[index % series.length],
                  }}
                />
                <Typography variant="body2" sx={{ flex: 1 }}>
                  {topic.label}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ color: 'text.secondary', fontWeight: 500 }}
                >
                  {Math.round((topic.value / totalConversations) * 100)}%
                </Typography>
              </Stack>
            ))}
          </Stack>
        </Paper>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'repeat(12, 1fr)' },
          gap: 3,
        }}
      >
        <Paper
          elevation={0}
          sx={{ ...cardSx, gridColumn: { lg: 'span 8' }, minWidth: 0 }}
        >
          <ChartHeading
            title="Messages over time"
            subtitle={`${numberFormat.format(totalMessages)} messages in the selected period`}
          />
          <Box
            role="img"
            aria-label={`Line chart of messages per ${bucketLabel} for the selected period`}
            sx={{ mt: 2, ...chartSx }}
          >
            <LineChart
              height={260}
              xAxis={[
                {
                  scaleType: 'point',
                  data: data.series.map((point) => point.label),
                },
              ]}
              yAxis={[{ width: 40 }]}
              series={[
                {
                  label: 'Messages',
                  data: data.series.map((point) => point.messages),
                  color: series[0],
                  area: true,
                  showMark: false,
                  curve: 'monotoneX',
                },
              ]}
              grid={{ horizontal: true }}
              hideLegend
              margin={{ top: 16, right: 28, bottom: 32, left: 0 }}
            />
          </Box>
        </Paper>

        <Paper elevation={0} sx={{ ...cardSx, gridColumn: { lg: 'span 4' } }}>
          <ChartHeading
            title="Top intents"
            subtitle="What people ask Mira to do"
          />
          <Stack spacing={3} sx={{ mt: 3 }}>
            {data.intents.map((intent, index) => (
              <Box key={intent.label}>
                <Stack
                  direction="row"
                  spacing={2}
                  sx={{
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    mb: 0.5,
                  }}
                >
                  <Typography variant="body2">{intent.label}</Typography>
                  <Typography
                    variant="caption"
                    sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
                  >
                    {intent.share}%
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={intent.share}
                  aria-label={`${intent.label}: ${intent.share}%`}
                  sx={{
                    height: 6,
                    borderRadius: `${radii.subtle}px`,
                    backgroundColor: (theme: Theme) =>
                      textAlpha(theme.palette.mode, 0.08),
                    '& .MuiLinearProgress-bar': {
                      backgroundColor: series[index % 2 === 0 ? 0 : 1],
                      borderRadius: `${radii.subtle}px`,
                    },
                  }}
                />
              </Box>
            ))}
          </Stack>
        </Paper>
      </Box>

      <Typography
        variant="caption"
        component="p"
        sx={{ color: 'text.secondary', mt: 3 }}
      >
        Sample data: conversation history is not stored on the server yet, so
        these numbers are illustrative.
      </Typography>
    </Container>
  )
}

type ChartHeadingProps = {
  title: string
  subtitle: string
}

function ChartHeading({ title, subtitle }: ChartHeadingProps) {
  return (
    <Box>
      <Typography variant="h3" component="h2" sx={{ fontSize: '1.125rem' }}>
        {title}
      </Typography>
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
        {subtitle}
      </Typography>
    </Box>
  )
}

type StatCardProps = {
  icon: ReactNode
  label: string
  value: string
  delta: number
  deltaUnit: string
  positiveIsGood?: boolean
}

function StatCard({
  icon,
  label,
  value,
  delta,
  deltaUnit,
  positiveIsGood = true,
}: StatCardProps) {
  const up = delta > 0
  const zero = delta === 0
  const good = positiveIsGood ? up : !up
  // A zero change is neutral: no arrow and no positive/negative colour.
  const formattedDelta = `${up ? '+' : ''}${delta}${deltaUnit}`
  const showArrow = !zero

  return (
    <Paper elevation={0} sx={{ ...cardSx, p: { xs: 2.5, md: 3 } }}>
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Box
            aria-hidden="true"
            sx={{
              width: 40,
              height: 40,
              flexShrink: 0,
              display: 'grid',
              placeItems: 'center',
              borderRadius: `${radii.control}px`,
              backgroundColor: (theme: Theme) =>
                accentAlpha(theme.palette.mode, 0.1),
              color: 'primary.main',
            }}
          >
            {icon}
          </Box>
          <Typography
            variant="caption"
            component="p"
            sx={{ color: 'text.secondary', fontWeight: 500 }}
          >
            {label}
          </Typography>
        </Stack>

        <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline' }}>
          <Typography
            component="p"
            sx={{
              fontSize: '1.75rem',
              fontWeight: 600,
              lineHeight: 1.1,
              letterSpacing: '-0.02em',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {value}
          </Typography>
          <Chip
            size="small"
            icon={
              showArrow ? (
                up ? (
                  <ArrowUpwardRounded fontSize="small" />
                ) : (
                  <ArrowDownwardRounded fontSize="small" />
                )
              ) : undefined
            }
            label={formattedDelta}
            sx={{
              height: 24,
              '& .MuiChip-label': { px: 0.75, fontSize: '0.75rem', fontWeight: 600 },
              '& .MuiChip-icon': { ml: 0.75, fontSize: 14 },
              backgroundColor: zero
                ? 'action.hover'
                : good
                  ? (theme: Theme) => accentAlpha(theme.palette.mode, 0.1)
                  : (theme: Theme) => alpha(theme.palette.error.main, 0.12),
              color: zero
                ? 'text.secondary'
                : good
                  ? 'primary.main'
                  : 'error.main',
            }}
          />
        </Stack>

        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
          vs. previous period
        </Typography>
      </Stack>
    </Paper>
  )
}
