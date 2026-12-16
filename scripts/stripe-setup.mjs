// One-time Stripe setup for okifit Pro. Safe to run again: it reuses what already exists.
//
//   STRIPE_SECRET_KEY=sk_live_... APP_URL=https://your-domain node scripts/stripe-setup.mjs
//
// Creates (or finds): the "okifit Pro" product, three prices (monthly $9.99, yearly $59.99,
// family yearly $89.99, looked up by lookup_key), the webhook endpoint for APP_URL, and the
// customer portal settings. Prints the environment variables to paste into Coolify.
// Use an sk_test_ key first to try everything in test mode.

import { assertTestKey, sandboxOrigin } from '../server/stripe-sandbox.mjs'

const KEY = process.env.STRIPE_SECRET_KEY
const APP_URL = (process.env.APP_URL || '').replace(/\/+$/, '')
if (!KEY || !/^https:\/\//.test(APP_URL)) {
  console.error('Usage: STRIPE_SECRET_KEY=sk_... APP_URL=https://your-domain node scripts/stripe-setup.mjs\n(Stripe webhooks need an https URL.)')
  process.exit(1)
}
const mode = /^(sk|rk)_live_/.test(KEY) ? 'LIVE' : 'TEST'
if (mode === 'TEST') { assertTestKey(KEY); sandboxOrigin(APP_URL) }

function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue
    const key = prefix ? `${prefix}[${k}]` : k
    if (Array.isArray(v)) v.forEach((item, i) => (typeof item === 'object' ? form(item, `${key}[${i}]`, out) : out.append(`${key}[${i}]`, String(item))))
    else if (typeof v === 'object') form(v, key, out)
    else out.append(key, String(v))
  }
  return out
}

async function stripe(method, path, body) {
  const url = `https://api.stripe.com/v1${path}${method === 'GET' && body ? `?${form(body)}` : ''}`
  const res = await fetch(url, { method, headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' }, body: method === 'GET' || !body ? undefined : form(body).toString() })
  const data = await res.json()
  if (!res.ok) throw new Error(`${method} ${path}: ${data?.error?.message || res.status}`)
  return data
}

const PRICES = [
  { env: 'STRIPE_PRICE_MONTHLY', lookup: 'oakifit_pro_monthly', amount: 999, interval: 'month', nickname: 'Pro monthly' },
  { env: 'STRIPE_PRICE_YEARLY', lookup: 'oakifit_pro_yearly', amount: 5999, interval: 'year', nickname: 'Pro yearly' },
  { env: 'STRIPE_PRICE_FAMILY', lookup: 'oakifit_pro_family_yearly', amount: 8999, interval: 'year', nickname: 'Pro family (4 people) yearly' },
]
const EVENTS = ['checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted']

console.log(`Stripe ${mode} mode`)

// Product
const products = await stripe('GET', '/products/search', { query: "metadata['app']:'oakifit' AND active:'true'" })
const product = products.data[0] ?? await stripe('POST', '/products', { name: 'okifit Pro', description: 'Unlimited AI meal logging and coaching, adaptive targets and advanced insights.', metadata: { app: 'oakifit' }, tax_code: 'txcd_10103001' })
console.log(`✓ product ${product.id}${products.data[0] ? ' (existing)' : ''}`)

const familyProducts = await stripe('GET', '/products/search', { query: "metadata['app']:'oakifit-family' AND active:'true'" })
const familyProduct = familyProducts.data[0] ?? await stripe('POST', '/products', { name: 'okifit Pro Family', metadata: { app: 'oakifit-family' }, tax_code: 'txcd_10103001' })

// Prices (immutable in Stripe: if the amount changed, create a new price and move the lookup key)
const env = {}
const existing = await stripe('GET', '/prices', { lookup_keys: PRICES.map((p) => p.lookup), limit: 10 })
for (const p of PRICES) {
  const productId = p.env === 'STRIPE_PRICE_FAMILY' ? familyProduct.id : product.id
  let price = existing.data.find((x) => x.product === productId && x.lookup_key === p.lookup && x.unit_amount === p.amount && x.recurring?.interval === p.interval && x.active)
  if (!price) {
    price = await stripe('POST', '/prices', { product: productId, currency: 'usd', unit_amount: p.amount, recurring: { interval: p.interval }, lookup_key: p.lookup, transfer_lookup_key: 'true', nickname: p.nickname, tax_behavior: 'exclusive' })
    console.log(`✓ price ${p.nickname} ${price.id} (created)`)
  } else console.log(`✓ price ${p.nickname} ${price.id} (existing)`)
  env[p.env] = price.id
}

// Webhook endpoint
const url = `${APP_URL}/api/stripe/webhook`
const hooks = await stripe('GET', '/webhook_endpoints', { limit: 100 })
const hook = hooks.data.find((h) => h.url === url)
if (hook) {
  await stripe('POST', `/webhook_endpoints/${hook.id}`, { enabled_events: EVENTS, disabled: 'false' })
  console.log(`✓ webhook ${hook.id} (existing). Its signing secret is only shown at creation: copy it from the Stripe dashboard, or delete the endpoint and run this again.`)
} else {
  const created = await stripe('POST', '/webhook_endpoints', { url, enabled_events: EVENTS, description: 'okifit subscriptions' })
  env.STRIPE_WEBHOOK_SECRET = created.secret
  // Save immediately: a later portal failure must not lose the one-time secret.
  console.log(`STRIPE_WEBHOOK_SECRET=${created.secret}`)
  console.log(`✓ webhook ${created.id} (created)`)
}

// Customer portal: cancel at period end, update card, see invoices, switch between plans.
const configs = await stripe('GET', '/billing_portal/configurations', { limit: 100 })
const existingPortal = configs.data.find(c => c.metadata?.app === 'okifit')
const portal = {
  metadata: { app: 'okifit' },
  business_profile: { headline: 'Manage your okifit Pro subscription', privacy_policy_url: `${APP_URL}/privacypolicy.html`, terms_of_service_url: `${APP_URL}/terms.html` },
  features: {
    customer_update: { enabled: 'true', allowed_updates: ['email', 'address'] },
    invoice_history: { enabled: 'true' },
    payment_method_update: { enabled: 'true' },
    subscription_cancel: { enabled: 'true', mode: 'at_period_end', cancellation_reason: { enabled: 'true', options: ['too_expensive', 'missing_features', 'unused', 'switched_service', 'other'] } },
    subscription_update: { enabled: 'true', default_allowed_updates: ['price'], proration_behavior: 'create_prorations', products: [{ product: product.id, prices: [env.STRIPE_PRICE_MONTHLY, env.STRIPE_PRICE_YEARLY] }, { product: familyProduct.id, prices: [env.STRIPE_PRICE_FAMILY] }] },
  },
}
const portalConfig = existingPortal ? await stripe('POST', `/billing_portal/configurations/${existingPortal.id}`, portal) : await stripe('POST', '/billing_portal/configurations', portal)
env.STRIPE_PORTAL_CONFIGURATION = portalConfig.id
console.log('✓ customer portal')

console.log(`\nPaste into Coolify → okifit → Environment Variables, then redeploy:\n`)
console.log(`STRIPE_SECRET_KEY=<the key you used>`)
for (const [k, v] of Object.entries(env)) console.log(`${k}=${v}`)
console.log(`APP_URL=${APP_URL}`)
