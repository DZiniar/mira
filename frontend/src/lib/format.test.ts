import { describe, expect, it } from 'vitest'

import { formatCost, formatNumber } from './format'

describe('formatNumber', () => {
  it('groups thousands the same way in every view', () => {
    expect(formatNumber(1_234_567)).toBe('1,234,567')
  })
})

describe('formatCost', () => {
  it('shows totals below one cent as a floor marker', () => {
    expect(formatCost(0.004)).toBe('<$0.01')
  })

  it('keeps four decimals in the precise breakdown', () => {
    expect(formatCost(0.004, true)).toBe('$0.0040')
  })

  it('does not mark zero as below a cent', () => {
    expect(formatCost(0)).toBe('$0.00')
  })
})
