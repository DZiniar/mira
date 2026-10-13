import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  LinearProgress,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  AccountBalanceWalletOutlined,
  ChatBubbleOutlined,
  DownloadRounded,
  EditOutlined,
  ForumOutlined,
  PaymentsOutlined,
  ReplyOutlined,
} from '@mui/icons-material'
import { BarChart, LineChart, PieChart } from '@mui/x-charts'
import { Link as RouterLink } from 'react-router-dom'
import {
  getUsageExport,
  setMyBudget,
  type BudgetStatus,
  type UsagePeriod,
  type UserUsageStats,
} from '../lib/api'
import {
  ChartHeading,
  LabelValueRow,
  LegendDot,
} from '../components/common/ChartParts'
import { chartGrid, chartHeights, chartSx } from '../components/common/chartStyles'
import { statGrid } from '../components/common/layouts'
import { PageHeader } from '../components/common/PageHeader'
import { PeriodToggle } from '../components/common/PeriodToggle'
import { StatCard } from '../components/common/StatCard'
import { SurfaceCard } from '../components/common/SurfaceCard'
import { useColorMode } from '../lib/color-mode-context'
import { formatCost, formatNumber } from '../lib/format'
import { prefersReducedMotion } from '../lib/motion'
import {
  getCachedUsage,
  loadUsage,
  updateCachedBudget,
} from '../lib/usage-stats'
import {
  chartColors,
  radii,
} from '../theme'

const bucketDateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
})

const usagePeriods: { value: UsagePeriod; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
]

const budgetStatusCopy: Record<
  BudgetStatus,
  { label: string; color: 'default' | 'success' | 'warning' | 'error' }
> = {
  unset: { label: 'Not set', color: 'default' },
  ok: { label: 'On track', color: 'success' },
  warning: { label: 'Near limit', color: 'warning' },
  exceeded: { label: 'Budget reached', color: 'error' },
}

const budgetMonthFormat = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const budgetResetFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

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
  const [budgetOpen, setBudgetOpen] = useState(false)
  const [budgetDraft, setBudgetDraft] = useState('')
  const [budgetError, setBudgetError] = useState<string | null>(null)
  const [savingBudget, setSavingBudget] = useState(false)
  const [exporting, setExporting] = useState(false)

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
  const budget = shown?.budget
  const budgetCopy = budgetStatusCopy[budget?.status ?? 'unset']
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
  // reported its token counts, so totals survive a browser reset. Costs apply
  // that model's price to the tokens, so the page reports money, not just usage.
  const tokenInput = shown?.tokenInput ?? 0
  const tokenOutput = shown?.tokenOutput ?? 0
  const tokenReplies = shown?.tokenReplies ?? 0
  const models = shown?.models ?? []
  const costInput = shown?.costInput ?? 0
  const costOutput = shown?.costOutput ?? 0
  const totalCost = shown?.cost ?? 0
  const inputShare =
    totalCost > 0 ? Math.round((costInput / totalCost) * 100) : 0
  const outputShare = totalCost > 0 ? 100 - inputShare : 0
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

  const openBudget = () => {
    setBudgetDraft(budget?.limit != null ? budget.limit.toFixed(2) : '')
    setBudgetError(null)
    setBudgetOpen(true)
  }

  const applyBudget = async (limit: number | null) => {
    setSavingBudget(true)
    setBudgetError(null)
    try {
      const next = await setMyBudget(limit)
      updateCachedBudget(next)
      setLoadedStats((current) =>
        current ? { ...current, budget: next } : current,
      )
      setBudgetOpen(false)
    } catch (cause) {
      setBudgetError(
        cause instanceof Error ? cause.message : 'Could not save the budget.',
      )
    } finally {
      setSavingBudget(false)
    }
  }

  const saveBudget = () => {
    const value = Number(budgetDraft)
    if (!budgetDraft.trim() || !Number.isFinite(value) || value < 0.01) {
      setBudgetError('Enter a monthly limit of at least $0.01.')
      return
    }
    if (value > 100_000) {
      setBudgetError('The limit cannot be more than $100,000.')
      return
    }
    void applyBudget(value)
  }

  const exportUsage = async () => {
    setExporting(true)
    setError(null)
    try {
      const blob = await getUsageExport(period)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `mira-usage-${period}.csv`
      document.body.append(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch {
      setError('Could not export your usage. Please try again.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <Container
      maxWidth="lg"
      component="main"
      sx={{ flex: 1, py: { xs: 3, md: 4 } }}
    >
      <PageHeader
        overline="Account"
        title="Usage"
        description="Your own activity in this workspace: conversations, messages and what you have spent talking to Mira."
        actions={
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            sx={{
              flexShrink: 0,
              alignItems: { xs: 'stretch', sm: 'center' },
            }}
          >
          <PeriodToggle
            value={period}
            options={usagePeriods}
            onChange={setPeriod}
            label="Reporting period"
          />
          <Button
            variant="outlined"
            size="small"
            startIcon={<DownloadRounded />}
            onClick={() => void exportUsage()}
            disabled={exporting}
            sx={{ minHeight: 44, flexShrink: 0 }}
          >
            {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
          </Stack>
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      <SurfaceCard sx={{ mb: 3 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          sx={{
            justifyContent: 'space-between',
            alignItems: { xs: 'flex-start', md: 'center' },
          }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack
              direction="row"
              spacing={1}
              sx={{ alignItems: 'center', flexWrap: 'wrap' }}
            >
              <AccountBalanceWalletOutlined fontSize="small" />
              <Typography variant="h4" component="h2">
                Monthly budget
              </Typography>
              {budget && (
                <Chip
                  size="small"
                  label={budgetCopy.label}
                  color={budgetCopy.color}
                  variant={budget.status === 'unset' ? 'outlined' : 'filled'}
                />
              )}
            </Stack>

            {budget ? (
              <>
                <Typography
                  variant="caption"
                  component="p"
                  sx={{ color: 'text.secondary', mt: 0.5 }}
                >
                  {budgetMonthFormat.format(budget.periodStart)} · resets{' '}
                  {budgetResetFormat.format(budget.periodEnd)}
                </Typography>

                {budget.limit !== null ? (
                  <>
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{
                        alignItems: 'baseline',
                        justifyContent: 'space-between',
                        mt: 2,
                      }}
                    >
                      <Typography variant="body2">
                        <Box component="span" sx={{ fontWeight: 700 }}>
                          {formatCost(budget.spent)}
                        </Box>{' '}
                        of {formatCost(budget.limit)} used
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{
                          color: 'text.secondary',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {budget.percent}%
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(100, budget.percent)}
                      color={
                        budget.status === 'exceeded'
                          ? 'error'
                          : budget.status === 'warning'
                            ? 'warning'
                            : 'primary'
                      }
                      aria-label={`${budget.percent}% of the monthly budget used`}
                      sx={{ mt: 1, height: 8, borderRadius: 999 }}
                    />
                    <Typography
                      variant="caption"
                      component="p"
                      sx={{ color: 'text.secondary', mt: 1 }}
                    >
                      {budget.remaining === 0
                        ? 'No budget left this month.'
                        : `${formatCost(budget.remaining ?? 0)} left this month.`}
                    </Typography>
                  </>
                ) : (
                  <Typography
                    variant="body2"
                    sx={{ color: 'text.secondary', mt: 1.5, maxWidth: 660 }}
                  >
                    No cap set. Add a monthly limit and Mira stops accepting new
                    messages when the month's spend reaches it.
                  </Typography>
                )}
              </>
            ) : (
              <Skeleton variant="text" width="60%" sx={{ mt: 1 }} />
            )}
          </Box>

          <Button
            variant="outlined"
            startIcon={<EditOutlined />}
            onClick={openBudget}
            disabled={!shown}
            sx={{ flexShrink: 0 }}
          >
            {budget?.limit != null ? 'Edit budget' : 'Set budget'}
          </Button>
        </Stack>

        {budget?.status === 'exceeded' && (
          <Alert severity="error" sx={{ mt: 2 }}>
            Budget reached. New chat messages are paused until you raise or
            remove the limit.
          </Alert>
        )}
      </SurfaceCard>

      <Box
        sx={{ ...statGrid, mb: 3 }}
      >
        <StatCard
          icon={<PaymentsOutlined fontSize="small" />}
          label="Spend"
          value={shown ? formatCost(totalCost) : null}
          delta={shown?.costDelta ?? null}
          deltaUnit="%"
          positiveIsGood={false}
        />
        <StatCard
          icon={<ForumOutlined fontSize="small" />}
          label="Conversations"
          value={shown ? formatNumber(shown.conversations) : null}
          delta={shown?.conversationsDelta ?? null}
          deltaUnit="%"
        />
        <StatCard
          icon={<ChatBubbleOutlined fontSize="small" />}
          label="Messages"
          value={shown ? formatNumber(shown.messages) : null}
          delta={shown?.messagesDelta ?? null}
          deltaUnit="%"
        />
        <StatCard
          icon={<ReplyOutlined fontSize="small" />}
          label="Active days"
          value={shown ? formatNumber(shown.activeDays) : null}
          delta={shown?.activeDaysDelta ?? null}
          deltaUnit={
            Math.abs(shown?.activeDaysDelta ?? 0) === 1 ? ' day' : ' days'
          }
        />
      </Box>

      <Box
        sx={{ ...chartGrid, mb: 3 }}
      >
        <SurfaceCard
          sx={{ gridColumn: { lg: 'span 8' }, minWidth: 0 }}
        >
          <ChartHeading
            title={`Messages per ${bucketLabel}`}
            subtitle={`${formatNumber(totalMessages)} messages in the last ${periodCaption?.toLowerCase()}`}
          />
          {totalMessages === 0 ? (
            <Typography
              variant="body2"
              sx={{ color: 'text.secondary', mt: 2 }}
            >
              No messages in this period.
            </Typography>
          ) : (
            <>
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
                  skipAnimation={prefersReducedMotion()}
                  height={chartHeights.bar}
                  borderRadius={radii.subtle}
                  xAxis={[{ scaleType: 'band', data: labels }]}
                  yAxis={[{ width: 36 }]}
                  series={[
                    {
                      label: 'Sent by you',
                      data: series.map((point) => point.sent),
                      color: colors[0],
                      stack: 'messages',
                    },
                    {
                      label: 'Reply from Mira',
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
                  ? `Busiest ${bucketLabel}: ${bucketDateFormat.format(peakPoint.start)} · ${formatNumber(peakPoint.sent + peakPoint.received)} messages`
                  : 'No messages in this period yet.'}
              </Typography>
            </>
          )}
        </SurfaceCard>

        <SurfaceCard sx={{ gridColumn: { lg: 'span 4' } }}>
          <ChartHeading
            title="Spending"
            subtitle={`${formatCost(totalCost)} for ${tokenReplies} ${replyWord} in the selected period`}
          />
          {totalCost === 0 ? (
            <Typography
              variant="body2"
              sx={{ color: 'text.secondary', mt: 2 }}
            >
              No spending in this period.
            </Typography>
          ) : (
            <>
              <Box
                role="img"
                aria-label="Donut chart of what you spent on input and output tokens"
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
                      data: [
                        {
                          id: 'sent',
                          value: costInput,
                          label: 'Sent by you',
                          color: colors[0],
                        },
                        {
                          id: 'received',
                          value: costOutput,
                          label: 'Reply from Mira',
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
                  label="Sent by you"
                  cost={costInput}
                  tokens={tokenInput}
                  share={inputShare}
                />
                <TokenRow
                  color={colors[3]}
                  label="Reply from Mira"
                  cost={costOutput}
                  tokens={tokenOutput}
                  share={outputShare}
                />
              </Stack>
            </>
          )}

          {models.length > 0 && (
            <>
              <Divider sx={{ my: 2 }} />
              <Typography
                variant="caption"
                component="p"
                sx={{ color: 'text.secondary', fontWeight: 600, mb: 1 }}
              >
                Spend by model
              </Typography>
              <Stack spacing={1}>
                {models.map((model) => (
                  <ModelRow
                    key={model.model}
                    model={model.model}
                    inputTokens={model.inputTokens}
                    outputTokens={model.outputTokens}
                    replies={model.replies}
                    cost={model.cost}
                    totalCost={totalCost}
                  />
                ))}
              </Stack>
            </>
          )}

        </SurfaceCard>
      </Box>

      <Box
        sx={chartGrid}
      >
        <SurfaceCard
          sx={{ gridColumn: { lg: 'span 8' }, minWidth: 0 }}
        >
          <ChartHeading
            title={`Conversations per ${bucketLabel}`}
            subtitle={`${formatNumber(totalConversations)} started in the selected period`}
          />
          {totalConversations === 0 ? (
            <Typography
              variant="body2"
              sx={{ color: 'text.secondary', mt: 2 }}
            >
              No conversations in this period.
            </Typography>
          ) : (
            <Box
              role="img"
              aria-label={`Line chart of conversations started per ${bucketLabel} for the selected period`}
              sx={{ mt: 2, ...chartSx }}
            >
              <LineChart
                skipAnimation={prefersReducedMotion()}
                height={chartHeights.line}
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
          )}
        </SurfaceCard>

        <SurfaceCard sx={{ gridColumn: { lg: 'span 4' } }}>
          <Stack spacing={3}>
            <Box>
              <Typography variant="h4" component="h2">
                Activity
              </Typography>
              {shown && shown.messages > 0 && (
                <Typography
                  variant="caption"
                  component="p"
                  sx={{ color: 'text.secondary' }}
                >
                  {lastActivity
                    ? `Last activity: ${lastActivity}.`
                    : 'Start a chat and your activity will appear here.'}
                </Typography>
              )}
              {!shown && <Skeleton variant="text" width="72%" />}
            </Box>

            {shown ? (
              shown.messages === 0 ? (
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  No activity in this period.
                </Typography>
              ) : (
                <Stack spacing={1.5}>
                  <SummaryRow
                    label="Replies from Mira"
                    value={formatNumber(shown.replies)}
                  />
                  <SummaryRow
                    label="Messages per conversation"
                    value={avgLength.toFixed(1)}
                  />
                </Stack>
              )
            ) : (
              <Stack spacing={1.5}>
                <SummaryRow label="Replies from Mira" value={null} />
                <SummaryRow label="Messages per conversation" value={null} />
              </Stack>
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
        </SurfaceCard>
      </Box>

      <Dialog
        open={budgetOpen}
        onClose={() => {
          if (!savingBudget) setBudgetOpen(false)
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Monthly budget</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Mira stops accepting new messages when this month's spend reaches
            the cap. The budget resets on the first day of each month (UTC).
          </DialogContentText>
          <TextField
            autoFocus
            fullWidth
            label="Monthly limit (USD)"
            value={budgetDraft}
            onChange={(event) => {
              setBudgetDraft(event.target.value)
              setBudgetError(null)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                saveBudget()
              }
            }}
            error={Boolean(budgetError)}
            helperText={budgetError ?? 'For example 5.00'}
            disabled={savingBudget}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          />
        </DialogContent>
        <DialogActions
          sx={{ px: 3, pb: 2, justifyContent: 'space-between' }}
        >
          <Button
            color="error"
            onClick={() => void applyBudget(null)}
            disabled={savingBudget || budget?.limit == null}
          >
            Remove budget
          </Button>
          <Stack direction="row" spacing={1}>
            <Button
              onClick={() => setBudgetOpen(false)}
              disabled={savingBudget}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={saveBudget}
              disabled={savingBudget}
            >
              {savingBudget ? 'Saving…' : 'Save'}
            </Button>
          </Stack>
        </DialogActions>
      </Dialog>
    </Container>
  )
}

type TokenRowProps = {
  color: string
  label: string
  /** Spend in USD for these tokens. */
  cost: number
  tokens: number
  share: number
}

function TokenRow({ color, label, cost, tokens, share }: TokenRowProps) {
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
        <Box>
          <Typography variant="body2">{label}</Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {formatNumber(tokens)} tokens
          </Typography>
        </Box>
      </Stack>
      <Typography
        variant="body2"
        sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
      >
        {formatCost(cost)} · {share}%
      </Typography>
    </Stack>
  )
}

type ModelRowProps = {
  model: string
  inputTokens: number
  outputTokens: number
  replies: number
  /** Spend in USD on this model's tokens. */
  cost: number
  totalCost: number
}

/** One model's line in the billing breakdown. */
function ModelRow({
  model,
  inputTokens,
  outputTokens,
  replies,
  cost,
  totalCost,
}: ModelRowProps) {
  const share = totalCost > 0 ? Math.round((cost / totalCost) * 100) : 0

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
          {formatNumber(replies)} {replies === 1 ? 'reply' : 'replies'} ·{' '}
          {formatNumber(inputTokens + outputTokens)} tokens
        </Typography>
      </Box>
      <Typography
        variant="body2"
        sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
      >
        {formatCost(cost, true)} · {share}%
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
    <LabelValueRow
      label={
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {label}
        </Typography>
      }
      value={
        value === null ? (
          <Skeleton variant="text" width={40} />
        ) : (
          <Typography
            variant="body2"
            sx={{ fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}
          >
            {value}
          </Typography>
        )
      }
    />
  )
}

