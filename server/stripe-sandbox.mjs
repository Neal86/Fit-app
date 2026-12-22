import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'

const MARKER = '.okifit-stripe-sandbox'
const fail = (message) => { throw new Error('Stripe sandbox isolation: ' + message) }

export function sandboxOrigin(raw) {
  let url
  try { url = new URL(raw) } catch { fail('APP_URL must be a dedicated HTTPS staging origin') }
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      url.pathname !== '/' || url.search || url.hash ||
      !/^okifit-(?:stage|staging|sandbox|qa)(?:-[a-z0-9-]+)?\.okimonkey\.com$/.test(url.hostname)) {
    fail('APP_URL must be a dedicated okifit-stage/staging/sandbox/qa HTTPS origin')
  }
  return url.origin
}

export function assertTestKey(key) {
  if (!/^(?:sk|rk)_test_[A-Za-z0-9]+$/.test(key || '')) fail('a Stripe test secret/restricted key is required')
}

// Called before the server touches SQLite. A nonempty unmarked volume is never
// adopted. This does not replace operator verification of distinct volume mounts.
export function prepareStripeSandbox(env, dataDir) {
  const marker = join(dataDir, MARKER)
  if (!env.FIT_STRIPE_SANDBOX || env.FIT_STRIPE_SANDBOX === '0') {
    if (existsSync(marker)) fail('sandbox volume cannot be opened outside sandbox mode')
    return
  }
  if (env.FIT_STRIPE_SANDBOX !== '1') fail('FIT_STRIPE_SANDBOX must be 0 or 1')
  const origin = sandboxOrigin(env.APP_URL)
  assertTestKey(env.STRIPE_SECRET_KEY)
  if (env.STRIPE_API_BASE) fail('STRIPE_API_BASE must be unset')
  for (const name of ['STRIPE_PRICE_MONTHLY', 'STRIPE_PRICE_YEARLY', 'STRIPE_PRICE_FAMILY']) {
    if (!/^price_[A-Za-z0-9]+$/.test(env[name] || '')) fail(name + ' must be a Stripe price ID')
  }
  if (new Set([env.STRIPE_PRICE_MONTHLY, env.STRIPE_PRICE_YEARLY, env.STRIPE_PRICE_FAMILY]).size !== 3) fail('three distinct prices required')
  if (!/^whsec_[A-Za-z0-9]+$/.test(env.STRIPE_WEBHOOK_SECRET || '')) fail('staging webhook secret required')
  if (!/^bpc_[A-Za-z0-9]+$/.test(env.STRIPE_PORTAL_CONFIGURATION || '')) fail('staging portal configuration required')
  if (!env.DATA_DIR || !isAbsolute(env.DATA_DIR) || resolve(env.DATA_DIR) !== resolve(dataDir)) fail('explicit absolute DATA_DIR required')
  for (const name of ['AI_API_KEY','SMTP_URL','MAIL_CENTER_TOKEN','MAIL_CENTER_URL','CRM_EVENTS_URL','CRM_EVENT_SECRET','CRM_MODE','REVENUECAT_SECRET_KEY','REVENUECAT_WEBHOOK_SECRET','STUDIO_METRICS_TOKEN','PRO_EMAILS']) {
    if (env[name]) fail(name + ' must be unset for the isolated web payment run')
  }
  mkdirSync(dataDir, { recursive: true })
  if (existsSync(marker)) {
    if (!lstatSync(marker).isFile() || readFileSync(marker, 'utf8') !== origin + '\n') fail('volume marker does not match staging origin')
  } else {
    if (readdirSync(dataDir).length) fail('refusing nonempty unmarked volume')
    writeFileSync(marker, origin + '\n', { flag: 'wx', mode: 0o600 })
  }
}

export function isSandboxEventAllowed(event, env = process.env) {
  return env.FIT_STRIPE_SANDBOX !== '1' || event?.livemode === false
}
