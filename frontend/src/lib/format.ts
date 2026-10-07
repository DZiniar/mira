/**
 * One number format for the whole app. Counts, tokens and chart labels all
 * read the same way, so a value does not change separators between a KPI card
 * and its tooltip.
 */
const numberFormat = new Intl.NumberFormat('en-US')

const moneyFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatNumber(value: number): string {
  return numberFormat.format(value)
}

/**
 * Totals below a cent read as "<$0.01" instead of rounding to "$0.00"; only
 * the per-model breakdown keeps four decimals, where small differences matter.
 */
export function formatCost(value: number, precise = false): string {
  if (value > 0 && value < 0.01) {
    return precise ? `$${value.toFixed(4)}` : '<$0.01'
  }
  return moneyFormat.format(value)
}
