import { useEffect, useState, type ReactNode } from 'react'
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
  Paper,
  Skeleton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import {
  AccountBalanceWalletOutlined,
  ArrowDownwardRounded,
  ArrowUpwardRounded,
  ChatBubbleOutlined,
  DownloadRounded,
  EditOutlined,
  ForumOutlined,
  PaymentsOutlined,
  ReplyOutlined,
} from '@mui/icons-material'
import { BarChart, LineChart, PieChart } from '@mui/x-charts'
import type { Theme } from '@mui/material/styles'
import { alpha } from '@mui/material/styles'
import { Link as RouterLink } from 'react-router-dom'
import {
  getUsageExport,
  setMyBudget,
  type BudgetStatus,
  type UsagePeriod,
  type UserUsageStats,
} from '../lib/api'
import { useColorMode } from '../lib/color-mode-context'
import {
  getCachedUsage,
  loadUsage,
  updateCachedBudget,
} from '../lib/usage-stats'
import {
  accentAlpha,
  cardShadow,
  chartColors,
  radii,
  textAlpha,
} from '../theme'

const numberFormat = new Intl.NumberFormat('en-US')

const moneyFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * Totals below a cent read as "<$0.01"; only the per-model breakdown keeps
 * four decimal places, where the difference between models matters.
 */
function formatCost(value: number, precise = false): string {
  if (value > 0 && value < 0.01) {
    return precise ? `$${value.toFixed(4)}` : '<$0.01'
  }
  return moneyFormat.format(value)
}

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
            what you have spent talking to Mira.
          </Typography>
        </Box>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{
            flexShrink: 0,
            alignItems: { xs: 'stretch', sm: 'center' },
          }}
        >
          <ToggleButtonGroup
            exclusive
            size="small"
            value={period}
            onChange={(_event, next: UsagePeriod | null) => {
              if (next) setPeriod(next)
            }}
            aria-label="Reporting period"
            sx={{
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
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      <Paper elevation={0} sx={{ ...cardSx, mb: 3 }}>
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
              <Typography variant="h3" component="h2" sx={{ fontSize: '1.125rem' }}>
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
        {budget?.status === 'warning' && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            You have used {budget.percent}% of this month's budget.
          </Alert>
        )}
      </Paper>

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
          value={shown ? numberFormat.format(shown.conversations) : null}
          delta={shown?.conversationsDelta ?? null}
          deltaUnit="%"
        />
        <StatCard
          icon={<ChatBubbleOutlined fontSize="small" />}
          label="Messages"
          value={shown ? numberFormat.format(shown.messages) : null}
          delta={shown?.messagesDelta ?? null}
          deltaUnit="%"
        />
        <StatCard
          icon={<ReplyOutlined fontSize="small" />}
          label="Active days"
          value={shown ? numberFormat.format(shown.activeDays) : null}
          delta={shown?.activeDaysDelta ?? null}
          deltaUnit={
            Math.abs(shown?.activeDaysDelta ?? 0) === 1 ? ' day' : ' days'
          }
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
            title="Spending"
            subtitle={`${formatCost(totalCost)} for ${tokenReplies} ${replyWord} in the selected period`}
          />
          <Box
            role="img"
            aria-label="Donut chart of what you spent on input and output tokens"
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
                      value: costInput,
                      label: 'Sent',
                      color: colors[0],
                    },
                    {
                      id: 'received',
                      value: costOutput,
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
              cost={costInput}
              tokens={tokenInput}
              share={inputShare}
            />
            <TokenRow
              color={colors[3]}
              label="Received from Mira"
              cost={costOutput}
              tokens={tokenOutput}
              share={outputShare}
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

          <Typography
            variant="caption"
            component="p"
            sx={{ color: 'text.secondary', mt: 2 }}
          >
            Tokens are reported by the model with each reply; the price is the
            model's rate per million tokens.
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
                label="Messages per conversation"
                value={shown ? avgLength.toFixed(1) : null}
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
        Conversation and message counts come from your saved history. Spend is
        calculated from the tokens each model reported for every reply, at that
        model's price per million tokens.
      </Typography>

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
            {numberFormat.format(tokens)} tokens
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
          {numberFormat.format(replies)} {replies === 1 ? 'reply' : 'replies'} ·{' '}
          {numberFormat.format(inputTokens + outputTokens)} tokens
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
  /** `null` when there is no previous period to compare against. */
  delta: number | null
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
  const up = (delta ?? 0) > 0
  const zero = delta === 0
  const good = positiveIsGood ? up : !up
  // A missing previous period is not growth; a zero change has no direction.
  const formattedDelta =
    delta === null ? 'New' : `${up ? '+' : ''}${delta}${deltaUnit}`
  const showArrow = delta !== null && delta !== 0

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
                backgroundColor:
                  delta === null || zero
                    ? 'action.hover'
                    : good
                      ? (theme: Theme) => accentAlpha(theme.palette.mode, 0.1)
                      : (theme: Theme) => alpha(theme.palette.error.main, 0.12),
                color:
                  delta === null || zero
                    ? 'text.secondary'
                    : good
                      ? 'primary.main'
                      : 'error.main',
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
