import { useEffect, useState, type ReactNode } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Divider,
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
  ReplyOutlined,
} from '@mui/icons-material'
import { BarChart, LineChart, PieChart } from '@mui/x-charts'
import type { Theme } from '@mui/material/styles'
import { alpha } from '@mui/material/styles'
import { Link as RouterLink } from 'react-router-dom'
import { getMyUsage, type UsagePeriod, type UserUsageStats } from '../lib/api'
import { useColorMode } from '../lib/color-mode-context'
import { useTokenUsage } from '../lib/token-usage'
import {
  accentAlpha,
  cardShadow,
  chartColors,
  radii,
  textAlpha,
} from '../theme'

const numberFormat = new Intl.NumberFormat('en-US')

const bucketDateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
})

const usagePeriods: { value: UsagePeriod; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
]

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

export function Usage() {
  const { mode } = useColorMode()
  const colors = chartColors[mode]
  const tokens = useTokenUsage()
  const [period, setPeriod] = useState<UsagePeriod>('30d')
  const [stats, setStats] = useState<UserUsageStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const loading = stats?.period !== period

  useEffect(() => {
    let active = true

    getMyUsage(period)
      .then((data) => {
        if (active) {
          setStats(data)
          setError(null)
        }
      })
      .catch(() => {
        if (active) setError('Could not load your usage. Please try again.')
      })

    return () => {
      active = false
    }
  }, [period])

  const series = stats?.series ?? []
  const bucketLabel =
    stats?.bucket === 'day' ? 'day' : stats?.bucket === 'week' ? 'week' : 'day'
  const labels = series.map((point) => bucketDateFormat.format(point.start))
  const totalMessages = series.reduce(
    (sum, point) => sum + point.sent + point.received,
    0,
  )
  const totalConversations = series.reduce(
    (sum, point) => sum + point.conversations,
    0,
  )
  const peakPoint = series.reduce<(typeof series)[number] | null>(
    (peak, point) =>
      !peak || point.sent + point.received > peak.sent + peak.received
        ? point
        : peak,
    null,
  )

  const totalTokens = tokens.inputTokens + tokens.outputTokens
  const sentShare =
    totalTokens > 0 ? Math.round((tokens.inputTokens / totalTokens) * 100) : 0
  const receivedShare = totalTokens > 0 ? 100 - sentShare : 0
  const replyWord = tokens.replies === 1 ? 'reply' : 'replies'
  const avgLength =
    stats && stats.conversations > 0
      ? stats.messages / stats.conversations
      : 0
  const periodCaption = usagePeriods.find(
    (option) => option.value === period,
  )?.label
  const lastActivity = stats?.lastActivity
    ? new Date(stats.lastActivity).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null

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
            Account
          </Typography>
          <Typography variant="h3" component="h1" sx={{ mt: 0.5, mb: 1 }}>
            Usage
          </Typography>
          <Typography
            variant="body2"
            component="p"
            sx={{ color: 'text.secondary', maxWidth: 520 }}
          >
            Your own activity in this workspace: conversations, messages and
            the tokens you have spent talking to Mira.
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

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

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
          value={loading || !stats ? '—' : numberFormat.format(stats.conversations)}
          delta={stats?.conversationsDelta ?? 0}
          deltaUnit="%"
        />
        <StatCard
          icon={<ChatBubbleOutlined fontSize="small" />}
          label="Messages"
          value={loading || !stats ? '—' : numberFormat.format(stats.messages)}
          delta={stats?.messagesDelta ?? 0}
          deltaUnit="%"
        />
        <StatCard
          icon={<NotesRounded fontSize="small" />}
          label="Messages per conversation"
          value={loading || !stats ? '—' : avgLength.toFixed(1)}
          delta={stats?.avgLengthDelta ?? 0}
          deltaUnit=""
        />
        <StatCard
          icon={<ReplyOutlined fontSize="small" />}
          label="Active days"
          value={loading || !stats ? '—' : numberFormat.format(stats.activeDays)}
          delta={stats?.activeDaysDelta ?? 0}
          deltaUnit=""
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
            title={`Messages per ${bucketLabel}`}
            subtitle={`${numberFormat.format(totalMessages)} messages in the last ${periodCaption?.toLowerCase()}`}
          />
          <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
            <LegendDot color={colors[0]} label="Sent by you" />
            <LegendDot color={colors[3]} label="Reply from Mira" />
          </Stack>
          <Box
            role="img"
            aria-label={`Stacked bar chart of sent and received messages per ${bucketLabel} for the selected period`}
            sx={{ mt: 1, ...chartSx }}
          >
            <BarChart
              height={300}
              borderRadius={radii.subtle}
              xAxis={[{ scaleType: 'band', data: labels }]}
              yAxis={[{ width: 36 }]}
              series={[
                {
                  label: 'Sent',
                  data: series.map((point) => point.sent),
                  color: colors[0],
                  stack: 'messages',
                },
                {
                  label: 'Received',
                  data: series.map((point) => point.received),
                  color: colors[3],
                  stack: 'messages',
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
            {peakPoint
              ? `Busiest ${bucketLabel}: ${bucketDateFormat.format(peakPoint.start)} · ${numberFormat.format(peakPoint.sent + peakPoint.received)} messages`
              : 'No messages in this period yet.'}
          </Typography>
        </Paper>

        <Paper elevation={0} sx={{ ...cardSx, gridColumn: { lg: 'span 4' } }}>
          <ChartHeading
            title="Token breakdown"
            subtitle={`From ${tokens.replies} ${replyWord} finished in this browser`}
          />
          <Box
            role="img"
            aria-label="Donut chart of tokens sent to Mira and received from Mira"
            sx={{ mt: 1, ...chartSx }}
          >
            <PieChart
              height={200}
              series={[
                {
                  innerRadius: 52,
                  paddingAngle: 2,
                  cornerRadius: radii.subtle,
                  data: [
                    {
                      id: 'sent',
                      value: tokens.inputTokens,
                      label: 'Sent',
                      color: colors[0],
                    },
                    {
                      id: 'received',
                      value: tokens.outputTokens,
                      label: 'Received',
                      color: colors[3],
                    },
                  ],
                },
              ]}
              hideLegend
            />
          </Box>
          <Stack spacing={1} sx={{ mt: 2 }}>
            <TokenRow
              color={colors[0]}
              label="Sent to Mira"
              value={tokens.inputTokens}
              share={sentShare}
            />
            <TokenRow
              color={colors[3]}
              label="Received from Mira"
              value={tokens.outputTokens}
              share={receivedShare}
            />
          </Stack>
          <Typography
            variant="caption"
            component="p"
            sx={{ color: 'text.secondary', mt: 2 }}
          >
            Token totals are stored locally in this browser, so another device
            or a cleared browser starts from zero.
          </Typography>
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
            title={`Conversations per ${bucketLabel}`}
            subtitle={`${numberFormat.format(totalConversations)} started in the selected period`}
          />
          <Box
            role="img"
            aria-label={`Line chart of conversations started per ${bucketLabel} for the selected period`}
            sx={{ mt: 2, ...chartSx }}
          >
            <LineChart
              height={260}
              xAxis={[{ scaleType: 'point', data: labels }]}
              yAxis={[{ width: 40 }]}
              series={[
                {
                  label: 'Conversations',
                  data: series.map((point) => point.conversations),
                  color: colors[0],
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
          <Stack spacing={3}>
            <Box>
              <Typography variant="h3" component="h2" sx={{ fontSize: '1.125rem' }}>
                Activity
              </Typography>
              <Typography
                variant="caption"
                component="p"
                sx={{ color: 'text.secondary' }}
              >
                {lastActivity
                  ? `Your most recent message was on ${lastActivity}.`
                  : 'Start a chat and your activity will appear here.'}
              </Typography>
            </Box>

            <Stack spacing={1.5}>
              <SummaryRow
                label="Replies from Mira"
                value={
                  loading || !stats ? '—' : numberFormat.format(stats.replies)
                }
              />
              <SummaryRow
                label="Active days"
                value={
                  loading || !stats ? '—' : numberFormat.format(stats.activeDays)
                }
              />
              <SummaryRow
                label="Last activity"
                value={lastActivity ?? '—'}
              />
            </Stack>

            {!loading && stats?.messages === 0 && (
              <>
                <Divider />
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Nothing in your history for this period yet.
                </Typography>
              </>
            )}

            <Button
              component={RouterLink}
              to="/dashboard"
              variant="outlined"
              sx={{ alignSelf: 'flex-start' }}
            >
              Open chat
            </Button>
          </Stack>
        </Paper>
      </Box>

      <Typography
        variant="caption"
        component="p"
        sx={{ color: 'text.secondary', mt: 3 }}
      >
        Conversation and message counts come from your saved history. Token
        totals live in this browser only.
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

type LegendDotProps = {
  color: string
  label: string
}

function LegendDot({ color, label }: LegendDotProps) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Box
        aria-hidden="true"
        sx={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          flexShrink: 0,
          backgroundColor: color,
        }}
      />
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {label}
      </Typography>
    </Stack>
  )
}

type TokenRowProps = {
  color: string
  label: string
  value: number
  share: number
}

function TokenRow({ color, label, value, share }: TokenRowProps) {
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: 'center', justifyContent: 'space-between' }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Box
          aria-hidden="true"
          sx={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            flexShrink: 0,
            backgroundColor: color,
          }}
        />
        <Typography variant="body2">{label}</Typography>
      </Stack>
      <Typography
        variant="body2"
        sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
      >
        {numberFormat.format(value)} · {share}%
      </Typography>
    </Stack>
  )
}

type SummaryRowProps = {
  label: string
  value: string
}

function SummaryRow({ label, value }: SummaryRowProps) {
  return (
    <Stack
      direction="row"
      spacing={2}
      sx={{ alignItems: 'baseline', justifyContent: 'space-between' }}
    >
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {label}
      </Typography>
      <Typography
        variant="body2"
        sx={{ fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}
      >
        {value}
      </Typography>
    </Stack>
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
  const good = positiveIsGood ? up : !up
  const formattedDelta = `${up ? '+' : ''}${delta}${deltaUnit}`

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
              up ? (
                <ArrowUpwardRounded fontSize="small" />
              ) : (
                <ArrowDownwardRounded fontSize="small" />
              )
            }
            label={formattedDelta}
            sx={{
              height: 24,
              '& .MuiChip-label': { px: 0.75, fontSize: '0.75rem', fontWeight: 600 },
              '& .MuiChip-icon': { ml: 0.75, fontSize: 14 },
              backgroundColor: good
                ? (theme: Theme) => accentAlpha(theme.palette.mode, 0.1)
                : (theme: Theme) => alpha(theme.palette.error.main, 0.12),
              color: good ? 'primary.main' : 'error.main',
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
