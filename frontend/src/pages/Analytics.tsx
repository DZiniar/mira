import { useState } from 'react'
import {
  Box,
  Container,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material'
import {
  ChatBubbleOutlined,
  ForumOutlined,
  NotesRounded,
  TimerOutlined,
} from '@mui/icons-material'
import { BarChart, LineChart, PieChart } from '@mui/x-charts'
import type { Theme } from '@mui/material/styles'
import { ChartHeading } from '../components/common/ChartParts'
import { chartGrid, chartHeights, chartSx } from '../components/common/chartStyles'
import { PageHeader } from '../components/common/PageHeader'
import { PeriodToggle } from '../components/common/PeriodToggle'
import { StatCard } from '../components/common/StatCard'
import { SurfaceCard } from '../components/common/SurfaceCard'
import { useColorMode } from '../lib/color-mode-context'
import { formatNumber } from '../lib/format'
import { prefersReducedMotion } from '../lib/motion'
import {
  chartColors,
  radii,
  textAlpha,
} from '../theme'
import {
  usageDatasets,
  usagePeriods,
  type UsagePeriod,
} from '../lib/usage-demo'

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
      <PageHeader
        overline="Admin"
        title="Analytics"
        description="How conversations across the workspace grow over time: volume, message length, response time and the topics people bring."
        actions={
          <PeriodToggle
            value={period}
            options={usagePeriods}
            onChange={setPeriod}
            label="Reporting period"
          />
        }
      />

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
          value={formatNumber(data.kpis.conversations)}
          delta={data.kpis.conversationsDelta}
          deltaUnit="%"
        />
        <StatCard
          icon={<ChatBubbleOutlined fontSize="small" />}
          label="Messages"
          value={formatNumber(data.kpis.messages)}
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
        sx={{ ...chartGrid, mb: 3 }}
      >
        <SurfaceCard
          sx={{ gridColumn: { lg: 'span 8' }, minWidth: 0 }}
        >
          <ChartHeading
            title={`Conversations per ${bucketLabel}`}
            subtitle={`${formatNumber(totalConversations)} conversations in the last ${period.replace('d', ' days')}`}
          />
          <Box
            role="img"
            aria-label={`Bar chart of conversations per ${bucketLabel} for the selected period`}
            sx={{ mt: 2, ...chartSx }}
          >
            <BarChart
              skipAnimation={prefersReducedMotion()}
              height={chartHeights.bar}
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
            {formatNumber(peakPoint.conversations)} conversations
          </Typography>
        </SurfaceCard>

        <SurfaceCard sx={{ gridColumn: { lg: 'span 4' } }}>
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
              skipAnimation={prefersReducedMotion()}
              height={chartHeights.pie}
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
        </SurfaceCard>
      </Box>

      <Box
        sx={chartGrid}
      >
        <SurfaceCard
          sx={{ gridColumn: { lg: 'span 8' }, minWidth: 0 }}
        >
          <ChartHeading
            title="Messages over time"
            subtitle={`${formatNumber(totalMessages)} messages in the selected period`}
          />
          <Box
            role="img"
            aria-label={`Line chart of messages per ${bucketLabel} for the selected period`}
            sx={{ mt: 2, ...chartSx }}
          >
            <LineChart
              skipAnimation={prefersReducedMotion()}
              height={chartHeights.line}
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
        </SurfaceCard>

        <SurfaceCard sx={{ gridColumn: { lg: 'span 4' } }}>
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
        </SurfaceCard>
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

