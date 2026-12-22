import { transaction } from './db.mjs'
import { nativeEntitlement } from './native-billing.mjs'
import { isSandboxEventAllowed } from './stripe-sandbox.mjs'
// Pro subscriptions via Stripe Checkout + webhooks, using the REST API directly (no SDK).
import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto'

const API = process.env.STRIPE_API_BASE || 'https://api.stripe.com/v1'
const DEFAULT_PRICES = { monthly: { amount: 999, currency: 'usd' }, yearly: { amount: 5999, currency: 'usd' }, family: { amount: 8999, currency: 'usd' } }
export const TRIAL_DAYS = 7
/** People a family plan covers besides the owner. */
export const FAMILY_EXTRA = Math.min(9, Math.max(1, Number(process.env.FAMILY_SIZE || 4) - 1))
const PRO_STATUSES = new Set(['active', 'trialing', 'past_due'])
const TERMINAL = new Set(['canceled', 'incomplete_expired'])
const SUB_STATUSES = new Set([...PRO_STATUSES, ...TERMINAL, 'incomplete','unpaid','paused'])
const customerId = obj => typeof obj?.customer === 'string' ? obj.customer : obj?.customer?.id

export const billingConfigured = () => !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_MONTHLY && process.env.STRIPE_PRICE_YEARLY)
export const familyConfigured = () => billingConfigured() && !!process.env.STRIPE_PRICE_FAMILY
const PRICE_ENV = { monthly: 'STRIPE_PRICE_MONTHLY', yearly: 'STRIPE_PRICE_YEARLY', family: 'STRIPE_PRICE_FAMILY' }
const proEmails = () => new Set((process.env.PRO_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))
export const freeAiWeekly = () => Math.max(0, Number(process.env.FREE_AI_WEEKLY ?? 5))
/** Fair-use ceiling for Pro: AI requests per rolling 24 hours (0 = no ceiling). Normal use never reaches it. */
export const proAiDaily = () => Math.max(0, Number(process.env.PRO_AI_DAILY ?? 50))

class BillingError extends Error { constructor(message, status = 502) { super(message); this.status = status; this.expose = true } }

/** Flatten nested objects into Stripe's form encoding (a[b][c]=v). */
function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue
    const key = prefix ? `${prefix}[${k}]` : k
    if (typeof v === 'object') form(v, key, out)
    else out.append(key, String(v))
  }
  return out
}

async function stripe(method, path, body, idempotencyKey) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20', ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) },
    body: body ? form(body).toString() : undefined,
    signal: AbortSignal.timeout(20000),
  }).catch(() => { throw new BillingError('The payment service is not responding. Try again.') })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    console.error('[stripe]', method, path, res.status, data?.error?.message)
    throw new BillingError('The payment service returned an error. Try again.')
  }
  return data
}

let priceCache
/** Real prices from Stripe so the app always shows exactly what will be billed. */
export async function prices() {
  if (!billingConfigured()) return DEFAULT_PRICES
  if (priceCache && priceCache.at > Date.now() - 3600_000) return priceCache.value
  try {
    const [m, y, f] = await Promise.all([
      stripe('GET', `/prices/${process.env.STRIPE_PRICE_MONTHLY}`), stripe('GET', `/prices/${process.env.STRIPE_PRICE_YEARLY}`),
      familyConfigured() ? stripe('GET', `/prices/${process.env.STRIPE_PRICE_FAMILY}`) : undefined,
    ])
    const value = { monthly: { amount: m.unit_amount, currency: m.currency }, yearly: { amount: y.unit_amount, currency: y.currency }, family: f ? { amount: f.unit_amount, currency: f.currency } : DEFAULT_PRICES.family }
    priceCache = { at: Date.now(), value }
    return value
  } catch {
    // Retry in 5 minutes; meanwhile show the last known (or default) prices.
    const value = priceCache?.value ?? DEFAULT_PRICES
    priceCache = { at: Date.now() - 55 * 60_000, value }
    return value
  }
}

/** The family plan owner sharing Pro with this email, if any. */
function familyOwner(db, email, now) {
  return db.prepare(`SELECT o.email FROM family_members f JOIN users o ON o.id = f.owner_id
    WHERE f.email = ? AND o.suspended=0 AND o.sub_plan = 'family' AND o.pro_until > ? LIMIT 1`).get(email, now)?.email
}

export function familyMembers(db, ownerId) {
  return db.prepare('SELECT email FROM family_members WHERE owner_id = ? ORDER BY created_at').all(ownerId).map((r) => r.email)
}

export function entitlement(db, user, now = Date.now()) {
  const row = db.prepare('SELECT email, verified, suspended, pro_until, sub_status, sub_plan, cancel_at_period_end, trial_used, stripe_customer_id FROM users WHERE id = ?').get(user.id)
  const comp = !!row.verified && !row.suspended && proEmails().has(row.email)
  const own = !row.suspended && (row.pro_until ?? 0) > now
  const sharedBy = row.verified && !row.suspended && !comp && !own ? familyOwner(db, row.email, now) : undefined
  const native = row.suspended ? undefined : nativeEntitlement(db, user.id, now)
  const pro = comp || own || !!sharedBy || !!native
  const used = db.prepare('SELECT COUNT(*) AS n FROM ai_usage WHERE user_id = ? AND ts > ?').get(user.id, now - 7 * 86400000).n
  return {
    pro,
    status: comp ? 'comp' : sharedBy ? 'family' : own ? row.sub_status : native ? 'native' : row.sub_status || 'none',
    store: native?.store,
    familyOwner: sharedBy,
    family: row.sub_plan === 'family' && own ? { members: familyMembers(db, user.id), max: FAMILY_EXTRA } : undefined,
    plan: row.sub_plan || undefined,
    renews: own && !comp ? row.pro_until : native?.renews,
    cancelAtPeriodEnd: own ? !!row.cancel_at_period_end : !!native?.cancelled,
    trialAvailable: !row.trial_used,
    canManage: !!row.stripe_customer_id && billingConfigured(),
    aiLimit: pro ? undefined : freeAiWeekly(),
    aiDailyLimit: pro && proAiDaily() ? proAiDaily() : undefined,
    aiUsed: pro ? undefined : used,
  }
}

/** Charge one AI use against the free allowance. Throws 402 when it is used up. */
export function useAi(db, user, now = Date.now()) {
  const ent = entitlement(db, user, now)
  if (!ent.pro && ent.aiUsed >= ent.aiLimit) {
    const err = new BillingError("You've used your free AI requests for this week. Upgrade to Pro for unlimited AI.", 402)
    err.code = 'ai_quota'
    throw err
  }
  const daily = proAiDaily()
  if (ent.pro && daily && db.prepare('SELECT COUNT(*) AS n FROM ai_usage WHERE user_id = ? AND ts > ?').get(user.id, now - 86400000).n >= daily) {
    const err = new BillingError("You've reached today's fair-use limit for AI. It resets within 24 hours.", 429)
    err.code = 'ai_fair_use'
    throw err
  }
  const { lastInsertRowid } = db.prepare('INSERT INTO ai_usage (user_id, ts) VALUES (?, ?)').run(user.id, now)
  db.prepare('DELETE FROM ai_usage WHERE ts < ?').run(now - 8 * 86400000)
  return () => db.prepare('DELETE FROM ai_usage WHERE rowid = ?').run(lastInsertRowid)
}

// A durable reservation precedes any provider call, so simultaneous requests
// (including different plans) cannot both create a trial. A retry uses the same
// Stripe idempotency key and the exact persisted request, not current settings.
// Protect provider I/O across processes, not just within one JS heap. Never
// steal a lock by elapsed time: the first worker may still have a provider
// request in flight. The operator runbook resolves an orphan fail-closed.
async function withPaymentLock(db,userId,operation,fn) {
  const lockId=randomUUID()
  const acquired=transaction(db,()=>{
    if(!db.prepare('SELECT 1 FROM users WHERE id=?').get(userId))return 'missing'
    return db.prepare('INSERT OR IGNORE INTO stripe_user_locks(user_id,lock_id,operation,acquired_at) VALUES(?,?,?,?)')
      .run(userId,lockId,operation,Date.now()).changes ? 'ok':'busy'
  })
  if(acquired==='missing'){
    if(operation==='webhook')return
    throw new BillingError('Account unavailable.',403)
  }
  if(acquired!=='ok'){
    const err=new BillingError('Payment confirmation is already running or awaiting reconciliation. Please retry later.',operation==='webhook'?503:409)
    err.code='payment_reconciliation_pending'
    throw err
  }
  try{return await fn()}finally{
    // Ownership token prevents an old worker from freeing a replacement lock.
    db.prepare('DELETE FROM stripe_user_locks WHERE user_id=? AND lock_id=?').run(userId,lockId)
  }
}
const checkoutInFlight = new Set()
const ATTEMPT_RETRY_MS = 15 * 60_000
const attemptFor = (db, id) => db.prepare('SELECT * FROM stripe_checkout_attempts WHERE user_id=?').get(id)
const removeAttempt = (db, id, key) => db.prepare('DELETE FROM stripe_checkout_attempts WHERE user_id=? AND attempt_id=?').run(id,key)
function checkoutConflict() {
  return new BillingError('A checkout is already open or awaiting confirmation. Finish it or wait for it to expire before trying again.', 409)
}
function requireOpenSession(session) {
  if (session?.status !== 'open' || typeof session.id !== 'string' || !session.id || typeof session.url !== 'string' || !session.url) throw checkoutConflict()
  return session.url
}
export async function createCheckout(db,user,plan,origin) {
  return withPaymentLock(db,user.id,'checkout',()=>createCheckoutLocked(db,user,plan,origin))
}
async function createCheckoutLocked(db, user, plan, origin) {
  if (!billingConfigured()) throw new BillingError('Subscriptions are not available yet.', 503)
  if (!Object.hasOwn(PRICE_ENV, plan) || (plan === 'family' && !familyConfigured())) throw new BillingError('Unknown plan.', 400)
  const attempt = transaction(db, () => {
    const row = db.prepare('SELECT email, stripe_customer_id, trial_used, pro_until, suspended, checkout_delete_lock, sub_id, sub_status FROM users WHERE id = ?').get(user.id)
    if (!row || row.suspended) throw new BillingError('Account unavailable.', 403)
    if (row.checkout_delete_lock) throw checkoutConflict()
    if ((row.sub_id && !TERMINAL.has(row.sub_status)) || (row.pro_until ?? 0) > Date.now() || nativeEntitlement(db, user.id)) throw new BillingError('You already have Pro. Manage it from your profile.', 409)
    const old = attemptFor(db,user.id)
    if (old) return old
    const key=randomUUID(), created=Date.now()
    const payload={
      mode: 'subscription',
      line_items: { 0: { price: process.env[PRICE_ENV[plan]], quantity: 1 } },
      ...(row.stripe_customer_id ? { customer: row.stripe_customer_id } : { customer_email: row.email }),
      client_reference_id: user.id,
      allow_promotion_codes: 'true',
      ...(process.env.STRIPE_AUTOMATIC_TAX === '1' ? { automatic_tax: { enabled: 'true' }, ...(row.stripe_customer_id ? { customer_update: { address: 'auto' } } : {}) } : {}),
      subscription_data: { metadata: { user_id: user.id, checkout_attempt: key }, ...(plan !== 'monthly' && !row.trial_used ? { trial_period_days: TRIAL_DAYS } : {}) },
      metadata: { user_id: user.id, checkout_attempt: key },
      // Explicit one-hour expiry; never assume expiry locally. Stripe confirms it.
      expires_at: Math.floor(created/1000)+3600,
      success_url: `${origin}/pro?checkout=success`,
      cancel_url: `${origin}/pro?checkout=cancel`,
    }
    db.prepare('INSERT INTO stripe_checkout_attempts(user_id,attempt_id,plan,origin,request_json,created_at) VALUES(?,?,?,?,?,?)')
      .run(user.id,key,plan,origin,JSON.stringify(payload),created)
    return attemptFor(db,user.id)
  })
  if (checkoutInFlight.has(attempt.attempt_id)) throw checkoutConflict()
  checkoutInFlight.add(attempt.attempt_id)
  let expired=false
  try {
    if (attempt.session_id) {
      const session=await stripe('GET',`/checkout/sessions/${encodeURIComponent(attempt.session_id)}`)
      if (session.id !== attempt.session_id) throw checkoutConflict()
      if (session.status==='expired') {
        removeAttempt(db,user.id,attempt.attempt_id)
        expired=true
      } else {
        if (attempt.plan!==plan || attempt.origin!==origin) throw checkoutConflict()
        if (attemptFor(db,user.id)?.attempt_id!==attempt.attempt_id || db.prepare('SELECT checkout_delete_lock FROM users WHERE id=?').get(user.id)?.checkout_delete_lock !== 0) throw checkoutConflict()
        return requireOpenSession(session)
      }
    } else {
      if (attempt.plan!==plan || attempt.origin!==origin) throw checkoutConflict()
      // Unknown provider outcome: retry with exactly the same key only well
      // inside Stripe's idempotency retention window; later require support.
      if (Date.now()-attempt.created_at>ATTEMPT_RETRY_MS) throw checkoutConflict()
      const session=await stripe('POST','/checkout/sessions',JSON.parse(attempt.request_json),attempt.attempt_id)
      const url=requireOpenSession(session)
      const stored=db.prepare('UPDATE stripe_checkout_attempts SET session_id=? WHERE user_id=? AND attempt_id=?').run(session.id,user.id,attempt.attempt_id)
      if (!stored.changes || db.prepare('SELECT checkout_delete_lock FROM users WHERE id=?').get(user.id)?.checkout_delete_lock !== 0) throw checkoutConflict()
      return url
    }
  } finally {
    checkoutInFlight.delete(attempt.attempt_id)
  }
  if(expired) return createCheckoutLocked(db,user,plan,origin)
  throw checkoutConflict()
}

export async function createPortal(db, user, origin) {
  const row = db.prepare('SELECT stripe_customer_id FROM users WHERE id = ?').get(user.id)
  if (!billingConfigured() || !row?.stripe_customer_id) throw new BillingError('No subscription to manage.', 400)
  const session = await stripe('POST', '/billing_portal/sessions', { customer: row.stripe_customer_id, configuration: process.env.STRIPE_PORTAL_CONFIGURATION || undefined, return_url: `${origin}/profile` })
  return session.url
}

/** Cancel immediately (used when an account is deleted). */
export async function cancelSubscription(db,userId) {
  return withPaymentLock(db,userId,'delete',()=>cancelSubscriptionLocked(db,userId))
}
async function cancelSubscriptionLocked(db, userId) {
  const locked=db.prepare('UPDATE users SET checkout_delete_lock=1 WHERE id=? AND checkout_delete_lock=0').run(userId)
  if(!locked.changes) throw checkoutConflict()
  try {
  // Account deletion must not discard an outstanding provider Checkout.
  // Unknown / completed-but-unconfirmed outcomes are intentionally fail-closed.
  const attempt=attemptFor(db,userId)
  if (attempt) {
    if (!billingConfigured() || !attempt.session_id || checkoutInFlight.has(attempt.attempt_id)) throw checkoutConflict()
    checkoutInFlight.add(attempt.attempt_id)
    try {
      let session=await stripe('GET',`/checkout/sessions/${encodeURIComponent(attempt.session_id)}`)
      if(session.id!==attempt.session_id) throw checkoutConflict()
      if(session.status==='open') session=await stripe('POST',`/checkout/sessions/${encodeURIComponent(attempt.session_id)}/expire`,{},attempt.attempt_id+'-expire')
      if(session.id!==attempt.session_id) throw checkoutConflict()
      if(session.status!=='expired'){
        // An incomplete subscription can already belong to a completed Checkout.
        // Cancel only the exact bound subscription; uncertain states fail closed.
        const row=db.prepare('SELECT sub_id FROM users WHERE id=?').get(userId)
        const linked=typeof session.subscription==='string'?session.subscription:session.subscription?.id
        if(session.status!=='complete'||!linked||row?.sub_id!==linked)throw checkoutConflict()
      }
      // Keep the reservation until the account deletion cascade removes it;
      // a concurrent checkout cannot start while cancellation is in flight.
    } finally { checkoutInFlight.delete(attempt.attempt_id) }
  }
  const row = db.prepare('SELECT sub_id, sub_status FROM users WHERE id = ?').get(userId)
  if (!row?.sub_id || TERMINAL.has(row.sub_status)) return
  // Never discard the account's only subscription reference if cancellation failed.
  if (!billingConfigured()) throw new BillingError('Subscription cancellation is unavailable. Contact support before deleting this account.', 503)
  const result = await stripe('DELETE', `/subscriptions/${encodeURIComponent(row.sub_id)}`)
  if (result.id !== row.sub_id || !TERMINAL.has(result.status)) throw checkoutConflict()
  const current = db.prepare('SELECT sub_id,sub_status FROM users WHERE id=?').get(userId)
  if (current?.sub_id !== row.sub_id && current?.sub_id && !TERMINAL.has(current.sub_status)) throw checkoutConflict()
  db.prepare('UPDATE users SET sub_status=?,pro_until=0,cancel_at_period_end=0 WHERE id=? AND sub_id=?').run(result.status,userId,row.sub_id)
  } catch(err) {
    db.prepare('UPDATE users SET checkout_delete_lock=0 WHERE id=?').run(userId)
    throw err
  }

}

export function verifyWebhook(raw, header, secret = process.env.STRIPE_WEBHOOK_SECRET, now = Date.now()) {
  if (!secret) throw new BillingError('Webhook secret not configured.', 503)
  const parts = Object.fromEntries(String(header || '').split(',').map((p) => p.split('=')).filter((p) => p.length === 2).map(([k, v]) => [k.trim(), v]))
  const signatures = String(header || '').split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3))
  const t = Number(parts.t)
  if (!t || !signatures.length || Math.abs(now / 1000 - t) > 300) throw new BillingError('Invalid signature.', 400)
  const expected = createHmac('sha256', secret).update(`${t}.${raw}`).digest()
  const ok = signatures.some((s) => { const b = Buffer.from(s, 'hex'); return b.length === expected.length && timingSafeEqual(b, expected) })
  if (!ok) throw new BillingError('Invalid signature.', 400)
  const event = JSON.parse(raw)
  if (!isSandboxEventAllowed(event)) throw new BillingError('Sandbox rejects non-test events.', 400)
  return event
}

function applySubscription(db, userId, sub) {
  const item = sub.items?.data?.[0]
  const periodEnd = sub.current_period_end ?? item?.current_period_end ?? 0
  const status = sub.status
  const graceMs = status === 'past_due' ? 3 * 86400000 : 0
  const proUntil = PRO_STATUSES.has(status) ? periodEnd * 1000 + graceMs : 0
  const interval = item?.price?.recurring?.interval
  const family = !!process.env.STRIPE_PRICE_FAMILY && item?.price?.id === process.env.STRIPE_PRICE_FAMILY
  db.prepare(`UPDATE users SET stripe_customer_id = COALESCE(?, stripe_customer_id), sub_id = ?, sub_status = ?, sub_plan = ?, pro_until = ?,
    cancel_at_period_end = ?, trial_used = CASE WHEN ? THEN 1 ELSE trial_used END WHERE id = ?`).run(
    typeof sub.customer === 'string' ? sub.customer : sub.customer?.id ?? null, sub.id, status,
    family ? 'family' : interval === 'year' ? 'yearly' : interval === 'month' ? 'monthly' : null, proUntil,
    sub.cancel_at_period_end ? 1 : 0, sub.trial_end ? 1 : 0, userId)
}

// Signed Checkout expiry resolves only the matching durable reservation. A
// delayed signed event for an earlier attempt cannot free the current attempt.
const handling = new Map()
export async function handleEvent(db,event) {
  const obj=event.data?.object ?? {}
  const checkout=event.type==='checkout.session.completed' && obj.mode==='subscription'
  const expiry=event.type==='checkout.session.expired' && obj.mode==='subscription'
  if (!checkout && !expiry && !event.type?.startsWith('customer.subscription.')) return
  if (!event.id) return
  const id=(checkout || expiry) ? obj.client_reference_id || obj.metadata?.user_id : obj.metadata?.user_id
  if (id && obj.metadata?.user_id && id !== obj.metadata.user_id) return
  const customer=customerId(obj)
  const direct=id && db.prepare('SELECT id FROM users WHERE id=?').get(id)?.id
  // Do not fall back to a different account when a specified account was deleted.
  if (id && !direct) return
  const matches=customer ? db.prepare('SELECT id FROM users WHERE stripe_customer_id=?').all(customer) : []
  if (matches.length>1 || (direct && matches[0] && matches[0].id!==direct)) return
  const userId=direct || matches[0]?.id
  if(!userId)return
  // Process deliveries in order of local arrival per user, including provider
  // reads. A failed fetch must not prevent the next delivery or mark it handled.
  const previous=handling.get(userId) || Promise.resolve()
  const task=previous.catch(()=>{}).then(()=>withPaymentLock(db,userId,'webhook',()=>applyEvent(db,event,obj,userId,checkout,expiry,customer)))
  handling.set(userId,task)
  try{return await task}finally{if(handling.get(userId)===task)handling.delete(userId)}
}
const matchesAttempt=(p,obj,sub)=>!!p && (
  (!!sub?.metadata?.checkout_attempt && sub.metadata.checkout_attempt===p.attempt_id) ||
  (!!obj.metadata?.checkout_attempt && obj.metadata.checkout_attempt===p.attempt_id) ||
  (!!p.session_id && obj.id===p.session_id))
async function applyEvent(db,event,obj,userId,checkout,expiry,eventCustomer) {
  if (db.prepare('SELECT 1 FROM stripe_subscription_events WHERE event_id=?').get(event.id)) return
  if(expiry){
    if (obj.status!=='expired' || !obj.id) return
    return transaction(db,()=>{
      const p=attemptFor(db,userId)
      if(p && matchesAttempt(p,obj) && (!p.session_id || p.session_id===obj.id))removeAttempt(db,userId,p.attempt_id)
    })
  }
  if(checkout && !obj.subscription)return
  const subId=checkout ? (typeof obj.subscription==='string'?obj.subscription:obj.subscription?.id) : obj.id
  if(typeof subId!=='string'||!subId)return
  let sub=checkout ? await stripe('GET', `/subscriptions/${encodeURIComponent(subId)}`) : obj
  const created=Number(event.created??0)
  if(!Number.isSafeInteger(created)||created<0)return
  if(sub.id!==subId||!SUB_STATUSES.has(sub.status))return
  // Same-second nonterminal snapshots have no reliable relative ordering.
  // Read the current provider subscription instead of letting delivery order
  // grant or revoke access. Terminal states are irreversible for that sub ID.
  let canonical=checkout
  for(let n=0;n<2;n++){
    const result=transaction(db,()=>{
      const user=db.prepare('SELECT * FROM users WHERE id=?').get(userId)
      if(!user)return
      const customer=customerId(sub)
      if(!customer || (eventCustomer && customer!==eventCustomer) ||
         (sub.metadata?.user_id && sub.metadata.user_id!==userId) ||
         (user.stripe_customer_id && user.stripe_customer_id!==customer) ||
         db.prepare('SELECT 1 FROM users WHERE stripe_customer_id=? AND id<>?').get(customer,userId))return
      const p=attemptFor(db,userId)
      const match=matchesAttempt(p,obj,sub)
      if(p && !match && user.sub_id!==subId)return
      // New subscription identity is only permitted for the initial legacy
      // binding or an explicit new Checkout after the old sub is terminal.
      if(user.sub_id && user.sub_id!==subId && (!TERMINAL.has(user.sub_status)||!match))return
      if(user.checkout_delete_lock && user.sub_id!==subId)throw checkoutConflict()
      if(user.sub_id===subId && TERMINAL.has(user.sub_status))return
      if(db.prepare('SELECT 1 FROM stripe_subscription_events WHERE subscription_id=? AND terminal=1 LIMIT 1').get(subId))return
      const last=db.prepare('SELECT MAX(created) AS last FROM stripe_subscription_events WHERE user_id=? AND subscription_id=?').get(userId,subId)?.last
      const terminal=TERMINAL.has(sub.status)
      if(!terminal && last!==null && last!==undefined && last>created)return
      if(!canonical && !terminal && last===created)return 'read-provider'
      const inserted=db.prepare('INSERT OR IGNORE INTO stripe_subscription_events VALUES (?,?,?,?,?)').run(event.id,userId,subId,created,Number(terminal))
      if(!inserted.changes)return
      applySubscription(db,userId,sub)
      if(p && match && (PRO_STATUSES.has(sub.status)||terminal))removeAttempt(db,userId,p.attempt_id)
      // A second event ID for the identical applied state must not grant a
      // second entitlement/CRM subscription outcome.
      if(user.sub_id===subId && user.sub_status===sub.status) return
      if(checkout)return 'checkout'
      return event.type==='customer.subscription.created'?'subscribed':event.type==='customer.subscription.deleted'?'churned':undefined
    })
    if(result!=='read-provider')return result
    sub=await stripe('GET',`/subscriptions/${encodeURIComponent(subId)}`)
    if(sub.id!==subId||!SUB_STATUSES.has(sub.status))throw new BillingError('Subscription confirmation unavailable.')
    canonical=true
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Owner adds someone to their family plan by email. They get Pro as soon as they sign in with it. */
export function addFamilyMember(db, user, email, now = Date.now()) {
  const owner = db.prepare('SELECT email, sub_plan, pro_until, suspended FROM users WHERE id = ?').get(user.id)
  if (owner.suspended || owner.sub_plan !== 'family' || !(owner.pro_until > now)) throw new BillingError('Only the owner of an active family plan can add people.', 403)
  const clean = String(email || '').trim().toLowerCase()
  if (!EMAIL_RE.test(clean) || clean.length > 254) throw new BillingError('Enter a valid email address.', 400)
  if (clean === owner.email) throw new BillingError('You are already on the plan.', 400)
  const members = familyMembers(db, user.id)
  if (members.includes(clean)) return members
  if (members.length >= FAMILY_EXTRA) throw new BillingError('Your family plan is full. Remove someone to add another person.', 409)
  db.prepare('INSERT INTO family_members (owner_id, email, created_at) VALUES (?, ?, ?)').run(user.id, clean, now)
  return familyMembers(db, user.id)
}

export function removeFamilyMember(db, user, email) {
  if (db.prepare("SELECT name FROM sqlite_master WHERE name='family_consent'").get()) {
    const member = db.prepare('SELECT id FROM users WHERE email=?').get(String(email || '').trim().toLowerCase())
    if (member) {
      db.prepare('DELETE FROM family_consent WHERE owner_id=? AND user_id=?').run(user.id, member.id)
      db.prepare('DELETE FROM family_response WHERE user_id=? AND item_id IN (SELECT id FROM family_board WHERE owner_id=?)').run(member.id,user.id)
      db.prepare('DELETE FROM family_board WHERE owner_id=? AND author_id=?').run(user.id,member.id)
    }
  }
  db.prepare('DELETE FROM family_members WHERE owner_id = ? AND email = ?').run(user.id, String(email || '').trim().toLowerCase())
  return familyMembers(db, user.id)
}
