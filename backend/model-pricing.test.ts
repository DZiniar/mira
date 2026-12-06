import { describe, expect, it } from 'vitest'

import { modelPrice, tokenCost } from './model-pricing'

describe('modelPrice', () => {
  it('returns the listed rate for a known model', () => {
    expect(modelPrice('hy4-flash')).toEqual({ input: 0.07, output: 0.281 })
  })

  it('falls back to the standard paid rate for an unknown model', () => {
    expect(modelPrice('not-a-model')).toEqual({ input: 0.15, output: 0.6 })
  })

  it('keeps free models at zero', () => {
    expect(modelPrice('beam-contributor')).toEqual({ input: 0, output: 0 })
  })
})

describe('tokenCost', () => {
  it('bills input and output tokens per million', () => {
    expect(tokenCost('deepseek-v4.1-flash', 1_000_000, 1_000_000)).toBeCloseTo(
      0.75,
      10,
    )
  })

  it('returns zero for a free model', () => {
    expect(tokenCost('beam-contributor', 50_000, 20_000)).toBe(0)
  })

  it('scales with the token counts', () => {
    expect(tokenCost('glm-5.3-flash', 1_000, 1_000)).toBeCloseTo(0.00065, 10)
  })
})
