/**
 * Per-model token prices, in USD per 1M tokens. The Usage page bills stored
 * replies with these rates, so the cost shown there matches the price list
 * rather than the browser clock or a client-side total.
 */
export type ModelPrice = {
  /** USD per 1M input tokens. */
  input: number
  /** USD per 1M output tokens. */
  output: number
}

const modelPrices: Record<string, ModelPrice> = {
  // Current Go model id. The old free id stays listed so replies stored while
  // it was available are still billed at the rate they were served at.
  'hy4-flash': { input: 0.07, output: 0.281 },
  'hy4-flash-free': { input: 0, output: 0 },
  // Go's contributor model is free in exchange for training on the requests.
  'beam-contributor': { input: 0, output: 0 },
  'glm-5.3-flash': { input: 0.15, output: 0.5 },
  'deepseek-v4.1-flash': { input: 0.15, output: 0.6 },
  // The mock reports estimated tokens instead of a real model call. It is
  // billed under its own name at the standard paid rate so demo usage still
  // shows a spend figure.
  mock: { input: 0.15, output: 0.6 },
}

/** A model missing from the table falls back to the standard paid rate. */
const fallbackPrice: ModelPrice = { input: 0.15, output: 0.6 }

export function modelPrice(model: string): ModelPrice {
  return modelPrices[model] ?? fallbackPrice
}

/** Cost of one reply in USD, from its reported token counts. */
export function tokenCost(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const price = modelPrice(model)
  return (
    (inputTokens * price.input + outputTokens * price.output) / 1_000_000
  )
}
