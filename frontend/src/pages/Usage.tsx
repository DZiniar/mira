import { useEffect, useState, type ReactNode } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Paper,
  Skeleton,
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
import type { UsagePeriod, UserUsageStats } from '../lib/api'
import { useColorMode } from '../lib/color-mode-context'
import { getCachedUsage, loadUsage } from '../lib/usage-stats'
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
  const [period, setPeriod] = useState<UsagePeriod>('30d')
  // The workspace prefetches the default period, so the first paint already
  // has numbers; a cold cache falls back to skeleton lines, not dashes.
  const [loadedStats, setLoadedStats] = useState<UserUsageStats | null>(() =>
    getCachedUsage(period),
  )
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    loadUsage(period)
      .then((data) => {
        if (active) {
          setLoadedStats(data)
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

  // A period switch renders before its request settles, so cached stats for
  // that period fill the gap; stats for another period are never shown.
  const shown =
    loadedStats?.period === period ? loadedStats : getCachedUsage(period)
  const series = shown?.series ?? []
  const bucketLabel =
    shown?.bucket === 'day' ? 'day' : shown?.bucket === 'week' ? 'week' : 'day'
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

  // Billing comes from the server: every stored reply carries the model that
  // reported its token counts, so totals survive a browser reset.
  const tokenInput = shown?.tokenInput ?? 0
  const tokenOutput = shown?.tokenOutput ?? 0
  const totalTokens = tokenInput + tokenOutput
  const tokenReplies = shown?.tokenReplies ?? 0
  const models = shown?.models ?? []
  const sentShare =
    totalTokens > 0 ? Math.round((tokenInput / totalTokens) * 100) : 0
  const receivedShare = totalTokens > 0 ? 100 - sentShare : 0
  const replyWord = tokenReplies === 1 ? 'reply' : 'replies'
  const avgLength =
    shown && shown.conversations > 0
      ? shown.messages / shown.conversations
      : 0
  const periodCaption = usagePeriods.find(
    (option) => option.value === period,
  )?.label
  const lastActivity = shown?.lastActivity
    ? new Date(shown.lastActivity).toLocaleDateString('en-US', {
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
          value={shown ? numberFormat.format(shown.conversations) : null}
          delta={shown?.conversationsDelta ?? 0}
          deltaUnit="%"
        />
        <StatCard
          icon={<ChatBubbleOutlined fontSize="small" />}
          label="Messages"
          value={shown ? numberFormat.format(shown.messages) : null}
          delta={shown?.messagesDelta ?? 0}
          deltaUnit="%"
        />
        <StatCard
          icon={<NotesRounded fontSize="small" />}
          label="Messages per conversation"
          value={shown ? avgLength.toFixed(1) : null}
          delta={shown?.avgLengthDelta ?? 0}
          deltaUnit=""
        />
        <StatCard
          icon={<ReplyOutlined fontSize="small" />}
          label="Active days"
          value={shown ? numberFormat.format(shown.activeDays) : null}
          delta={shown?.activeDaysDelta ?? 0}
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
            title="Token billing"
            subtitle={`${numberFormat.format(totalTokens)} tokens reported by the model across ${tokenReplies} ${replyWord}`}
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
                      value: tokenInput,
                      label: 'Sent',
                      color: colors[0],
                    },
                    {
                      id: 'received',
                      value: tokenOutput,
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
              value={tokenInput}
              share={sentShare}
            />
            <TokenRow
              color={colors[3]}
              label="Received from Mira"
              value={tokenOutput}
              share={receivedShare}
            />
          </Stack>

          {models.length > 0 && (
            <>
              <Divider sx={{ my: 2 }} />
              <Typography
                variant="caption"
                component="p"
                sx={{ color: 'text.secondary', fontWeight: 600, mb: 1 }}
              >
                Billing by model
              </Typography>
              <Stack spacing={1}>
                {models.map((model) => (
                  <ModelRow
                    key={model.model}
                    model={model.model}
                    inputTokens={model.inputTokens}
                    outputTokens={model.outputTokens}
                    replies={model.replies}
                    totalTokens={totalTokens}
                  />
                ))}
              </Stack>
            </>
          )}

          <Typography
            variant="caption"
            component="p"
            sx={{ color: 'text.secondary', mt: 2 }}
          >
            Counts are reported by the model and saved with each reply on the
            server.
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
              {shown ? (
                <Typography
                  variant="caption"
                  component="p"
                  sx={{ color: 'text.secondary' }}
                >
                  {lastActivity
                    ? `Your most recent message was on ${lastActivity}.`
                    : 'Start a chat and your activity will appear here.'}
                </Typography>
              ) : (
                <Skeleton variant="text" width="72%" />
              )}
            </Box>

            <Stack spacing={1.5}>
              <SummaryRow
                label="Replies from Mira"
                value={shown ? numberFormat.format(shown.replies) : null}
              />
              <SummaryRow
                label="Active days"
                value={shown ? numberFormat.format(shown.activeDays) : null}
              />
              <SummaryRow
                label="Last activity"
                value={shown ? (lastActivity ?? '—') : null}
              />
            </Stack>

            {shown?.messages === 0 && (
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
        totals are the usage reported by each model and billed per reply.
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

type ModelRowProps = {
  model: string
  inputTokens: number
  outputTokens: number
  replies: number
  totalTokens: number
}

/** One model's line in the billing breakdown. */
function ModelRow({
  model,
  inputTokens,
  outputTokens,
  replies,
  totalTokens,
}: ModelRowProps) {
  const total = inputTokens + outputTokens
  const share = totalTokens > 0 ? Math.round((total / totalTokens) * 100) : 0

  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: 'baseline', justifyContent: 'space-between' }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography
          variant="body2"
          sx={{
            fontFamily: 'monospace',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {model}
        </Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {numberFormat.format(replies)} {replies === 1 ? 'reply' : 'replies'}
        </Typography>
      </Box>
      <Typography
        variant="body2"
        sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
      >
        {numberFormat.format(total)} · {share}%
      </Typography>
    </Stack>
  )
}

type SummaryRowProps = {
  label: string
  /** `null` while the stats are still loading. */
  value: string | null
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
      {value === null ? (
        <Skeleton variant="text" width={40} />
      ) : (
        <Typography
          variant="body2"
          sx={{ fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}
        >
          {value}
        </Typography>
      )}
    </Stack>
  )
}

type StatCardProps = {
  icon: ReactNode
  label: string
  /** `null` while the stats are still loading. */
  value: string | null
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
          {value === null ? (
            <Skeleton
              variant="text"
              width={64}
              sx={{ fontSize: '1.75rem', lineHeight: 1.1 }}
            />
          ) : (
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
          )}
          {value === null ? (
            <Skeleton
              variant="rounded"
              width={52}
              height={24}
              sx={{ borderRadius: 999 }}
            />
          ) : (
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
          )}
        </Stack>

        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
          vs. previous period
        </Typography>
      </Stack>
    </Paper>
  )
}
