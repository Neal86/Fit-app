// Estimated AI spend from recorded token counts. Prices are USD per 1M tokens (standard tier).
// Unknown models (other providers) can be priced with AI_PRICE_IN / AI_PRICE_OUT.
export const MODEL_PRICES = {
  'gpt-4o-mini': [0.15, 0.6],
  'gpt-4.1-mini': [0.4, 1.6],
  'gpt-5-mini': [0.25, 2.0],
  'gpt-5-nano': [0.05, 0.4],
  'gpt-5.4-mini': [0.75, 4.5],
  'gpt-5.4-nano': [0.2, 1.25],
}

export function priceOf(model) {
  const name = String(model).replace(/^openai\//, '').toLowerCase()
  // Dated snapshots (gpt-4o-mini-2024-07-18) use the base model's price.
  const key = Object.keys(MODEL_PRICES).sort((a, b) => b.length - a.length).find((k) => name === k || name.startsWith(`${k}-2`))
  if (key) return MODEL_PRICES[key]
  const inp = Number(process.env.AI_PRICE_IN), out = Number(process.env.AI_PRICE_OUT)
  return inp >= 0 && out >= 0 && process.env.AI_PRICE_IN ? [inp, out] : undefined
}

/** Rows of { model, calls, input, output } → per-model and total estimated USD. */
export function aiSpend(rows) {
  const models = rows.map((r) => {
    const p = priceOf(r.model)
    return { model: r.model, calls: r.calls, input: r.input, output: r.output, usd: p ? Math.round(((r.input * p[0] + r.output * p[1]) / 1e6) * 100) / 100 : undefined }
  })
  return { days: 30, models, usd: Math.round(models.reduce((s, m) => s + (m.usd ?? 0), 0) * 100) / 100, calls: models.reduce((s, m) => s + m.calls, 0), unpriced: models.some((m) => m.usd === undefined) }
}
