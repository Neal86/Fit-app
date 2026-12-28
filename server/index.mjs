import { deleteAccountData } from './account-data.mjs'
import { challengeSchema, listChallenges, changeChallenge } from './challenges.mjs'
import { familySchema, familyBoard, changeFamilyBoard } from './family.mjs'
import { studioOverview, metrics } from './studio.mjs'
import { operationsSchema, recordCampaign, recordMoney, moneyReport, growthReport, usersPage, audit, changeAccess, validServiceToken } from './operations.mjs'
import { nativeSchema, nativeConfigured, refreshNative, verifyNativeWebhook } from './native-billing.mjs'
import { crmSchema, crmConfigured, crmEmit, startCrm } from './crm-events.mjs'
// okifit API + static web server (Node 22+, built-in SQLite). Only runtime dependency: nodemailer.
import http from 'node:http'
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash, randomUUID } from 'node:crypto'
import { promisify } from 'node:util'
import { gzipSync } from 'node:zlib'
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openDatabase, transaction } from './db.mjs'
import { prepareStripeSandbox } from './stripe-sandbox.mjs'
import { pull, push } from './sync.mjs'
import { mailConfigured, sendMail } from './mail.mjs'
import { listBackups, startBackups } from './backup.mjs'
import { addFamilyMember, billingConfigured, cancelSubscription, createCheckout, createPortal, entitlement, FAMILY_EXTRA, familyConfigured, freeAiWeekly, handleEvent, prices, removeFamilyMember, TRIAL_DAYS, useAi, verifyWebhook } from './billing.mjs'
import { aiConfig, estimateFood, readLabel, coachReply, buildPlan, setUsageRecorder } from './ai.mjs'
import { socialSchema, socialProfile, updateSocial, recordReferral, leaderboard } from './social.mjs'
import { aiSpend } from './costs.mjs'

const scrypt = promisify(scryptCb)
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const PORT = Number(process.env.PORT || 3000)
const STATIC_DIR = resolve(process.env.STATIC_DIR || join(ROOT, 'dist'))
const DATA_DIR = resolve(process.env.DATA_DIR || join(ROOT, 'data'))
const SESSION_DAYS = 90
const EXTRA_ORIGINS = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
// Capacitor native shells load from these origins.
const NATIVE_ORIGINS = ['capacitor://localhost', 'https://localhost', 'http://localhost']

prepareStripeSandbox(process.env, DATA_DIR)
mkdirSync(DATA_DIR, { recursive: true })
const db = openDatabase(join(DATA_DIR, 'fitflow.db'))
socialSchema(db)
familySchema(db)
challengeSchema(db)
nativeSchema(db)
operationsSchema(db)
crmSchema(db)
startBackups(db, DATA_DIR)
crmConfigured()
startCrm(db)
const ADMIN_EMAILS = new Set((process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))
const APP_VERSION = '4.7.0'

// ---------- helpers ----------
class HttpError extends Error { constructor(status, message) { super(message); this.status = status } }
const sha256 = (s) => createHash('sha256').update(s).digest('hex')
const now = () => Date.now()

function json(res, status, body, extraHeaders = {}) {
  const payload = JSON.stringify(body)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders })
  res.end(payload)
}

async function readRaw(req, limitBytes) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limitBytes) throw new HttpError(413, 'Request is too large.')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

async function readJson(req, limitBytes) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limitBytes) throw new HttpError(413, 'Request is too large.')
    chunks.push(chunk)
  }
  if (!size) return {}
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new HttpError(400, 'Invalid JSON.') }
}

/** Fixed-window rate limiter keyed by string. */
function limiter(max, windowMs) {
  const hits = new Map()
  setInterval(() => { const t = now(); for (const [k, v] of hits) if (v.reset < t) hits.delete(k) }, windowMs).unref()
  return (key) => {
    const t = now()
    const entry = hits.get(key)
    if (!entry || entry.reset < t) { hits.set(key, { count: 1, reset: t + windowMs }); return true }
    entry.count++
    return entry.count <= max
  }
}
const authLimit = limiter(Number(process.env.AUTH_RATE_LIMIT || 10), 15 * 60 * 1000)
const aiLimit = limiter(Number(process.env.AI_HOURLY_LIMIT || 40), 60 * 60 * 1000)
const barcodeLimit = limiter(60, 60 * 60 * 1000)
const mailLimit = limiter(5, 60 * 60 * 1000)
const telemetryLimit = limiter(240, 60 * 60 * 1000)

const clientIp = (req) => (String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown')

// ---------- auth ----------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const key = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 })
  return { salt, hash: key.toString('hex') }
}

function createSession(userId) {
  const token = randomBytes(32).toString('base64url')
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(sha256(token), userId, now(), now() + SESSION_DAYS * 86400000)
  return token
}

function requireUser(req) {
  const header = String(req.headers.authorization || '')
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token) throw new HttpError(401, 'Sign in required.')
  const row = db.prepare('SELECT s.user_id AS id, s.expires_at, u.email, u.verified, u.email_confirmed_at, u.suspended FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?').get(sha256(token))
  if (!row || row.expires_at < now()) throw new HttpError(401, 'Your session expired. Please sign in again.')
  if (row.suspended) throw new HttpError(403, 'Account access is suspended. Contact support.')
  return { id: row.id, email: row.email, verified: !!row.verified && (!ADMIN_EMAILS.has(row.email) || row.email_confirmed_at > 0), admin: ADMIN_EMAILS.has(row.email) && row.email_confirmed_at > 0, tokenHash: sha256(token) }
}

async function verifyPassword(user, password) {
  const { hash } = await hashPassword(String(password || ''), user.salt)
  const a = Buffer.from(hash, 'hex')
  const b = Buffer.from(user.pass_hash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

function createToken(userId, kind, hours) {
  const token = randomBytes(32).toString('base64url')
  db.prepare('DELETE FROM tokens WHERE user_id = ? AND kind = ?').run(userId, kind)
  db.prepare('INSERT INTO tokens (token_hash, user_id, kind, expires_at) VALUES (?, ?, ?, ?)').run(sha256(token), userId, kind, now() + hours * 3600_000)
  return token
}

function consumeToken(token, kind) {
  const row = db.prepare('SELECT user_id, expires_at FROM tokens WHERE token_hash = ? AND kind = ?').get(sha256(String(token || '')), kind)
  if (!row || row.expires_at < now()) throw new HttpError(400, kind === 'reset' ? 'This reset link has expired or was already used. Request a new one.' : 'This verification link has expired. Send a new one from your profile.')
  db.prepare('DELETE FROM tokens WHERE token_hash = ?').run(sha256(String(token)))
  return row.user_id
}

/** Public origin for links in emails: APP_URL, else the request's forwarded host. */
function appUrl(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '')
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim()
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim()
  return `${proto}://${host}`
}
const langOf = (v) => (String(v || '').startsWith('zh') ? 'zh' : 'en')

async function sendVerification(req, userId, email, lang) {
  if (!mailConfigured()) return false
  const admin = ADMIN_EMAILS.has(email)
  const kind = admin ? 'reset' : 'verify'
  const link = `${appUrl(req)}/${admin ? 'reset-password' : 'verify-email'}?token=${createToken(userId, kind, admin ? 1 : 72)}`
  await sendMail(kind, email, link, lang)
  return true
}

function countEvent(name, n = 1) {
  db.prepare('INSERT INTO daily_events (day, name, count) VALUES (?, ?, ?) ON CONFLICT(day, name) DO UPDATE SET count = count + excluded.count').run(new Date().toISOString().slice(0, 10), name, n)
}

// ---------- routes ----------
const routes = []
const route = (method, pattern, handler) => routes.push({ method, pattern, handler })

route('GET', /^\/healthz$/, (_req, res) => { db.prepare('SELECT 1').get(); res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok') })

route('POST', /^\/api\/auth\/register$/, async (req, res) => {
  if (!authLimit(`reg:${clientIp(req)}`)) throw new HttpError(429, 'Too many attempts. Try again later.')
  const { email, password, lang, referral, campaign } = await readJson(req, 10_000)
  const normalized = String(email || '').trim().toLowerCase()
  if (!EMAIL_RE.test(normalized) || normalized.length > 200) throw new HttpError(400, 'Enter a valid email address.')
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) throw new HttpError(400, 'Password must be at least 8 characters.')
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(normalized)) throw new HttpError(409, 'An account with this email already exists. Sign in instead.')
  const { salt, hash } = await hashPassword(password)
  const id = randomUUID()
  const verified = mailConfigured() || ADMIN_EMAILS.has(normalized) ? 0 : 1
  db.prepare('INSERT INTO users (id, email, pass_hash, salt, created_at, verified, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, normalized, hash, salt, now(), verified, now())
  crmEmit(db, 'signup', id, { key: 'signup' })
  recordReferral(db, id, referral)
  recordCampaign(db, id, campaign)
  countEvent('signup')
  await sendVerification(req, id, normalized, langOf(lang)).catch(() => console.error('[mail] verification delivery failed'))
  json(res, 201, { token: createSession(id), email: normalized, verified: !!verified, admin: false })
})

route('POST', /^\/api\/auth\/login$/, async (req, res) => {
  const { email, password } = await readJson(req, 10_000)
  const normalized = String(email || '').trim().toLowerCase()
  if (!authLimit(`login:${clientIp(req)}:${normalized}`)) throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.')
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalized)
  // Always run the hash so response time does not reveal whether the email exists.
  const ok = user ? await verifyPassword(user, password) : (await hashPassword(String(password || '')), false)
  if (!ok) throw new HttpError(401, 'Email or password is incorrect.')
  if (user.suspended) throw new HttpError(403, 'Account access is suspended. Contact support.')
  db.prepare('UPDATE users SET last_seen = ? WHERE id = ?').run(now(), user.id)
  crmEmit(db, 'login', user.id, { key: new Date().toISOString().slice(0, 10) })
  json(res, 200, { token: createSession(user.id), email: user.email, verified: !!user.verified && (!ADMIN_EMAILS.has(user.email) || !!user.email_confirmed_at), admin: ADMIN_EMAILS.has(user.email) && !!user.email_confirmed_at })
})

route('POST', /^\/api\/auth\/forgot$/, async (req, res) => {
  const { email, lang } = await readJson(req, 10_000)
  const normalized = String(email || '').trim().toLowerCase()
  if (!mailLimit(`forgot:${clientIp(req)}`) || !mailLimit(`forgot:${normalized}`)) throw new HttpError(429, 'Too many requests. Try again later.')
  const user = EMAIL_RE.test(normalized) ? db.prepare('SELECT id, email FROM users WHERE email = ?').get(normalized) : undefined
  if (user) {
    const link = `${appUrl(req)}/reset-password?token=${createToken(user.id, 'reset', 1)}`
    await sendMail('reset', user.email, link, langOf(lang)).catch((err) => console.error('[mail] reset failed:', err?.message))
  }
  // Same answer whether or not the account exists.
  json(res, 200, { ok: true, mail: mailConfigured() })
})

route('POST', /^\/api\/auth\/reset$/, async (req, res) => {
  const { token, password } = await readJson(req, 10_000)
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) throw new HttpError(400, 'Password must be at least 8 characters.')
  const userId = consumeToken(token, 'reset')
  const { salt, hash } = await hashPassword(password)
  transaction(db, () => {
    db.prepare('UPDATE users SET pass_hash = ?, salt = ?, verified = 1, email_confirmed_at = ? WHERE id = ?').run(hash, salt, now(), userId)
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId)
  })
  crmEmit(db, 'reset', userId)
  const user = db.prepare('SELECT email,email_confirmed_at FROM users WHERE id = ?').get(userId)
  json(res, 200, { token: createSession(userId), email: user.email, verified: true, admin: ADMIN_EMAILS.has(user.email) && !!user.email_confirmed_at })
})

route('POST', /^\/api\/auth\/verify$/, async (req, res) => {
  const { token } = await readJson(req, 10_000)
  const userId = consumeToken(token, 'verify')
  const owner = db.prepare('SELECT email FROM users WHERE id=?').get(userId)
  if (ADMIN_EMAILS.has(owner.email)) throw new HttpError(400, 'Use password reset to verify administrator ownership and secure the account.')
  db.prepare('UPDATE users SET verified = 1, email_confirmed_at = ? WHERE id = ?').run(now(), userId)
  crmEmit(db, 'verified', userId, { key: 'verified' })
  json(res, 200, { ok: true })
})

route('POST', /^\/api\/auth\/resend-verification$/, async (req, res) => {
  const user = requireUser(req)
  const { lang } = await readJson(req, 10_000)
  if (user.verified) return json(res, 200, { ok: true, verified: true })
  if (!mailLimit(`verify:${user.id}`)) throw new HttpError(429, 'Too many emails. Try again later.')
  if (!mailConfigured()) throw new HttpError(503, 'Email delivery is not configured. Contact support.')
  await sendVerification(req, user.id, user.email, langOf(lang))
  json(res, 200, { ok: true, mail: mailConfigured() })
})

route('POST', /^\/api\/auth\/logout$/, async (req, res) => {
  const user = requireUser(req)
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(user.tokenHash)
  json(res, 200, { ok: true })
})

route('GET', /^\/api\/me$/, async (req, res) => {
  const user = requireUser(req)
  await refreshNative(db, user.id).catch(() => {})
  json(res, 200, { id: user.id, email: user.email, verified: user.verified, admin: user.admin, mail: mailConfigured(), plan: entitlement(db, user) })
})

route('DELETE', /^\/api\/account$/, async (req, res) => {
  const user = requireUser(req)
  const { password } = await readJson(req, 10_000)
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id)
  if (!row || !(await verifyPassword(row, password))) throw new HttpError(403, 'Password is incorrect.')
  await cancelSubscription(db, user.id)
  deleteAccountData(db, user.id)
  crmEmit(db, 'withdraw', user.id, { key: 'withdraw' })
  json(res, 200, { ok: true })
})

route('GET', /^\/api\/sync$/, async (req, res, _m, url) => {
  const user = requireUser(req)
  const since = Math.max(0, Number(url.searchParams.get('since')) || 0)
  if (user.suspended) throw new HttpError(403, 'Account access is suspended. Contact support.')
  db.prepare('UPDATE users SET last_seen = ? WHERE id = ?').run(now(), user.id)
  json(res, 200, pull(db, user.id, since))
})

route('POST', /^\/api\/sync$/, async (req, res) => {
  const user = requireUser(req)
  json(res, 200, push(db, user.id, await readJson(req, 20 * 1024 * 1024)))
})

const nativeLimit = limiter(20, 60000)
route('GET', /^\/api\/native-billing\/config$/, (_req, res) => {
  json(res, 200, { enabled: nativeConfigured(), iosKey: process.env.REVENUECAT_IOS_PUBLIC_KEY || '', androidKey: process.env.REVENUECAT_ANDROID_PUBLIC_KEY || '' })
})
route('POST', /^\/api\/native-billing\/sync$/, async (req, res) => {
  const user = requireUser(req)
  if (!nativeConfigured()) throw new HttpError(503, 'Store subscriptions are not configured.')
  if (!nativeLimit(user.id)) throw new HttpError(429, 'Please wait before retrying.')
  await refreshNative(db, user.id, true)
  json(res, 200, { plan: entitlement(db, user) })
})
route('POST', /^\/api\/revenuecat\/webhook$/, async (req, res) => {
  verifyNativeWebhook(req.headers.authorization)
  const { event } = await readJson(req, 100000)
  if (!event || typeof event !== 'object') throw new HttpError(400, 'Invalid event.')
  const ids = [...new Set([event.app_user_id, ...(Array.isArray(event.transferred_from) ? event.transferred_from : []), ...(Array.isArray(event.transferred_to) ? event.transferred_to : [])])].filter(id=>typeof id==='string').slice(0,20)
  for (const id of ids) if (db.prepare('SELECT id FROM users WHERE id=?').get(id)) await refreshNative(db,id,true)
  if (event.id && typeof event.app_user_id === 'string' && db.prepare('SELECT id FROM users WHERE id=?').get(event.app_user_id)) {
    if (['INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION', 'CANCELLATION', 'EXPIRATION'].includes(event.type)) {
      if (event.type === 'INITIAL_PURCHASE' && event.period_type === 'TRIAL') crmEmit(db, 'trial', event.app_user_id, { key: 'rc/' + event.id })
      else crmEmit(db, 'subscription', event.app_user_id, { key: 'rc/' + event.id })
    }
    if (['INITIAL_PURCHASE', 'RENEWAL', 'NON_RENEWING_PURCHASE'].includes(event.type) && event.period_type !== 'TRIAL' && typeof event.price_in_purchased_currency === 'number' && event.price_in_purchased_currency > 0 && event.currency) {
      crmEmit(db, 'order', event.app_user_id, { key: 'rcorder/' + event.id, currency: event.currency, cents: Math.round(event.price_in_purchased_currency * 100), payment: event.transaction_id || event.id })
    }
  }
  json(res,200,{ ok:true })
})

route('GET', /^\/api\/social$/, (req, res) => {
  const user = requireUser(req)
  json(res, 200, { ...socialProfile(db, user.id), leaderboard: leaderboard(db, user.id) })
})
route('PUT', /^\/api\/social$/, async (req, res) => {
  const user = requireUser(req)
  json(res, 200, updateSocial(db, user.id, await readJson(req, 2000)))
})

route('GET', /^\/api\/ai\/status$/, (_req, res) => {
  const cfg = aiConfig()
  json(res, 200, { enabled: cfg.enabled, vision: cfg.vision })
})

setUsageRecorder(({ model, input, output }) => {
  db.prepare(`INSERT INTO ai_tokens (day, model, calls, input, output) VALUES (?, ?, 1, ?, ?)
    ON CONFLICT(day, model) DO UPDATE SET calls = calls + 1, input = input + excluded.input, output = output + excluded.output`).run(new Date().toISOString().slice(0, 10), String(model).slice(0, 80), input, output)
})

function aiGuard(req) {
  const user = requireUser(req)
  if (!aiConfig().enabled) throw new HttpError(503, 'The AI coach is not configured on this server.')
  if (mailConfigured() && !user.verified) throw new HttpError(403, 'Verify your email to use the AI coach. Check your inbox or resend the email from your profile.')
  if (!aiLimit(user.id)) throw new HttpError(429, 'AI limit reached for this hour. Try again later.')
  const refund = useAi(db, user)
  return { user, refund }
}

/** Run an AI call; the free-tier credit is returned if the call fails. */
async function withAi(req, fn) {
  const { refund } = aiGuard(req)
  try { return await fn() } catch (err) { refund(); throw err }
}

route('POST', /^\/api\/ai\/plan$/, async (req, res) => {
  const { context, request, lang } = await readJson(req, 200_000)
  const out = await withAi(req, () => buildPlan(context, String(request || '').slice(0, 600), langOf(lang)))
  countEvent('ai_plan')
  json(res, 200, out)
})

route('POST', /^\/api\/ai\/food$/, async (req, res) => {
  requireUser(req)
  const { text, image, lang, mode } = await readJson(req, 8 * 1024 * 1024)
  if (image && (typeof image !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(image))) throw new HttpError(400, 'Unsupported image.')
  if (image && !aiConfig().vision) throw new HttpError(503, 'Photo recognition is not enabled on this server.')
  if (mode === 'label') {
    // Nutrition facts panel -> values per 100 g, used when a barcode is not in the database.
    if (!image) throw new HttpError(400, 'Add a photo of the nutrition label.')
    const label = await withAi(req, () => readLabel({ image, lang: langOf(lang) }))
    if (!label) throw new HttpError(422, "Couldn't find a nutrition label in that photo. Try a closer, sharper shot.")
    countEvent('ai_label')
    return json(res, 200, { label })
  }
  if (!image && (!text || String(text).trim().length < 2)) throw new HttpError(400, 'Describe what you ate.')
  const items = await withAi(req, () => estimateFood({ text: text ? String(text).slice(0, 500) : undefined, image, lang: langOf(lang) }))
  countEvent(image ? 'ai_photo' : 'ai_food')
  json(res, 200, { items })
})

route('POST', /^\/api\/ai\/coach$/, async (req, res) => {
  requireUser(req)
  const { context, messages } = await readJson(req, 300_000)
  if (!Array.isArray(messages) || !messages.length) throw new HttpError(400, 'No message.')
  const clean = messages.slice(-12).map((m) => ({ role: m?.role === 'assistant' ? 'assistant' : 'user', content: String(m?.content || '').slice(0, 2000) })).filter((m) => m.content)
  const reply = await withAi(req, () => coachReply(context, clean))
  countEvent('ai_coach')
  json(res, 200, reply)
})

route('GET', /^\/api\/billing\/config$/, async (_req, res) => {
  json(res, 200, { enabled: billingConfigured(), family: familyConfigured(), familySize: FAMILY_EXTRA + 1, prices: await prices(), trialDays: TRIAL_DAYS, freeAiWeekly: freeAiWeekly() })
})

route('POST', /^\/api\/billing\/checkout$/, async (req, res) => {
  const user = requireUser(req)
  const { plan } = await readJson(req, 10_000)
  countEvent(`checkout_${plan === 'monthly' ? 'monthly' : plan === 'family' ? 'family' : 'yearly'}`)
  json(res, 200, { url: await createCheckout(db, user, plan, appUrl(req)) })
})

route('POST', /^\/api\/billing\/portal$/, async (req, res) => {
  const user = requireUser(req)
  json(res, 200, { url: await createPortal(db, user, appUrl(req)) })
})

route('GET', /^\/api\/challenges$/, (req,res)=>json(res,200,listChallenges(db,requireUser(req).id)))
route('POST', /^\/api\/challenges$/, async(req,res)=>{const user=requireUser(req);json(res,200,changeChallenge(db,user.id,await readJson(req,4000)))})
route('GET', /^\/api\/family\/board$/, (req, res) => json(res, 200, familyBoard(db, requireUser(req))))
route('POST', /^\/api\/family\/board$/, async (req, res) => {
  const user = requireUser(req)
  json(res, 200, changeFamilyBoard(db, user, await readJson(req, 4000)))
})

route('POST', /^\/api\/family$/, async (req, res) => {
  const user = requireUser(req)
  const { email, lang } = await readJson(req, 10_000)
  const members = addFamilyMember(db, user, email)
  countEvent('family_invite')
  if (mailLimit(user.id)) await sendMail('family', String(email).trim().toLowerCase(), appUrl(req), langOf(lang)).catch((err) => console.error('[mail] family failed:', err?.message))
  json(res, 200, { members })
})

route('DELETE', /^\/api\/family\/([^/]+)$/, async (req, res, match) => {
  const user = requireUser(req)
  json(res, 200, { members: removeFamilyMember(db, user, decodeURIComponent(match[1])) })
})

const stripeCustomerId = (o) => (typeof o?.customer === 'string' ? o.customer : o?.customer?.id)
function crmStripeUser(event) {
  const o = event.data?.object ?? {}
  const id = o.client_reference_id || o.metadata?.user_id
  const byId = id && db.prepare('SELECT id FROM users WHERE id = ?').get(id)?.id
  if (byId) return byId
  const customer = stripeCustomerId(o)
  return customer && db.prepare('SELECT id FROM users WHERE stripe_customer_id = ?').get(customer)?.id
}
function crmStripeCustomerUser(o) {
  const customer = stripeCustomerId(o)
  return customer && db.prepare('SELECT id FROM users WHERE stripe_customer_id = ?').get(customer)?.id
}

route('POST', /^\/api\/stripe\/webhook$/, async (req, res) => {
  const event = verifyWebhook(await readRaw(req, 1024 * 1024), req.headers['stripe-signature'])
  const outcome = await handleEvent(db, event)
  recordMoney(db, event)
  if (outcome) countEvent(`pro_${outcome}`)
  if (outcome === 'checkout' || outcome === 'subscribed' || outcome === 'churned') {
    const userId = crmStripeUser(event)
    if (userId && event.id) crmEmit(db, 'subscription', userId, { key: event.id })
  }
  const o = event.data?.object
  if (o && (event.type === 'invoice.paid' || event.type === 'invoice.payment_succeeded') && o.amount_paid > 0) {
    const userId = crmStripeCustomerUser(o)
    if (userId) crmEmit(db, 'order', userId, { key: 'inv/' + o.id, currency: o.currency, cents: o.amount_paid, payment: o.id })
  }
  if (o && event.type === 'charge.refunded' && o.amount_refunded > 0) {
    const userId = crmStripeCustomerUser(o)
    if (userId) crmEmit(db, 'refund', userId, { key: 'ref/' + o.id + '/' + o.amount_refunded, currency: o.currency, cents: o.amount_refunded, payment: o.id })
  }
  json(res, 200, { received: true })
})

const EVENT_NAMES = new Set(['goal_card_shared', 'goal_card_downloaded', 'review_open', 'insight_action', 'checkin', 'light_session', 'meal_saved', 'voice_used', 'csv_export', 'paywall_view', 'app_open', 'onboarding_complete', 'workout_complete', 'food_logged', 'weight_logged', 'plan_regenerated', 'health_connected', 'lang_zh', 'lang_en'])
route('POST', /^\/api\/telemetry$/, async (req, res) => {
  if (!telemetryLimit(clientIp(req))) return json(res, 202, { ok: false })
  const body = await readJson(req, 50_000)
  const events = Array.isArray(body.events) ? body.events.slice(0, 50) : []
  const counts = new Map()
  for (const e of events) if (EVENT_NAMES.has(e)) counts.set(e, (counts.get(e) || 0) + 1)
  for (const [name, n] of counts) countEvent(name, n)
  const err = body.error
  if (err && typeof err.message === 'string') {
    countEvent('client_error')
    db.prepare('INSERT INTO client_errors (ts, message, stack, url, ua, version) VALUES (?, ?, ?, ?, ?, ?)').run(
      now(), /^(app|promise|window): (Error|TypeError|RangeError)$/.test(err.message) ? err.message : 'app: Error', null,
      null, null, typeof err.version === 'string' && /^[0-9]{1,4}[.][0-9]{1,4}[.][0-9]{1,4}$/.test(err.version) ? err.version : null)
    db.prepare('DELETE FROM client_errors WHERE id <= (SELECT MAX(id) - 5000 FROM client_errors)').run()
  }
  json(res, 202, { ok: true })
})

function requireAdmin(req) {
  const user = requireUser(req)
  if (!user.admin) throw new HttpError(403, 'Admins only.')
  return user
}

route('GET', /^\/api\/admin\/users$/, (req,res,_m,url) => {
  requireAdmin(req)
  json(res,200,usersPage(db,url.searchParams.get('q')??'',url.searchParams.get('offset')??0))
})
route('POST', /^\/api\/admin\/users\/([^/]+)\/access$/, async (req,res,m) => {
  const actor=requireAdmin(req),body=await readJson(req,4000)
  changeAccess(db,actor.id,m[1],body.suspended,ADMIN_EMAILS)
  json(res,200,{ok:true})
})
route('GET', /^\/api\/admin\/audit$/, (req,res) => {
  requireAdmin(req)
  json(res,200,{items:db.prepare('SELECT action,target_id,detail,ts FROM admin_audit ORDER BY id DESC LIMIT 100').all()})
})

route('GET', /^\/api\/studio\/metrics$/, (req,res) => {
  if(!validServiceToken(req.headers.authorization,process.env.STUDIO_METRICS_TOKEN))throw new HttpError(401,'Unauthorized.')
  json(res,200,metrics(db))
})
route('GET', /^\/api\/admin\/launch$/, (req,res) => {
  requireAdmin(req)
  json(res,200,{checks:[
    {name:'AI',configured:aiConfig().enabled},
    {name:'Web payments',configured:billingConfigured()},
    {name:'Email',configured:mailConfigured()},
    {name:'Legal contact',configured:[process.env.LEGAL_NAME,process.env.LEGAL_ADDRESS,process.env.SUPPORT_EMAIL].every(value=>!!value?.trim())},
    {name:'Native purchases',configured:nativeConfigured()},
    {name:'Database backups',configured:listBackups(DATA_DIR).length>0}
  ],note:'Configuration checks only. Store approval, physical-device testing, payment delivery and backup restoration require separate validation.'})
})
route('GET', /^\/api\/admin\/studio$/, async (req,res) => {
  requireAdmin(req)
  json(res,200,await studioOverview(db))
})

route('GET', /^\/api\/admin\/stats$/, async (req, res) => {
  requireAdmin(req)
  const day = 86400000
  const count = (sql, ...args) => db.prepare(sql).get(...args).n
  const since30 = new Date(now() - 30 * day).toISOString().slice(0, 10)
  json(res, 200, {
    version: APP_VERSION,
    users: {
      total: count('SELECT COUNT(*) AS n FROM users'),
      verified: count('SELECT COUNT(*) AS n FROM users WHERE verified = 1'),
      new7d: count('SELECT COUNT(*) AS n FROM users WHERE created_at > ?', now() - 7 * day),
      active1d: count('SELECT COUNT(*) AS n FROM users WHERE last_seen > ?', now() - day),
      active7d: count('SELECT COUNT(*) AS n FROM users WHERE last_seen > ?', now() - 7 * day),
      active30d: count('SELECT COUNT(*) AS n FROM users WHERE last_seen > ?', now() - 30 * day),
    },
    records: count('SELECT COUNT(*) AS n FROM records WHERE deleted = 0'),
    contributions: count('SELECT COUNT(DISTINCT code) AS n FROM barcode_contrib'),
    family: count("SELECT COUNT(*) AS n FROM users WHERE sub_plan = 'family' AND pro_until > ?", now()),
    aiSpend: aiSpend(db.prepare('SELECT model, SUM(calls) AS calls, SUM(input) AS input, SUM(output) AS output FROM ai_tokens WHERE day >= ? GROUP BY model').all(new Date(now() - 30 * 86400000).toISOString().slice(0, 10))),
    subscriptions: {
      pro: count('SELECT COUNT(*) AS n FROM users WHERE pro_until > ?', now()),
      trialing: count("SELECT COUNT(*) AS n FROM users WHERE sub_status = 'trialing' AND pro_until > ?", now()),
      monthly: count("SELECT COUNT(*) AS n FROM users WHERE sub_status = 'active' AND sub_plan = 'monthly' AND pro_until > ?", now()),
      yearly: count("SELECT COUNT(*) AS n FROM users WHERE sub_status = 'active' AND sub_plan = 'yearly' AND pro_until > ?", now()),
      canceling: count('SELECT COUNT(*) AS n FROM users WHERE cancel_at_period_end = 1 AND pro_until > ?', now()),
      prices: await prices(),
    },
    billing: billingConfigured(),
    events: db.prepare('SELECT day, name, count FROM daily_events WHERE day >= ? ORDER BY day DESC, name').all(since30),
    errors: db.prepare('SELECT ts, message, stack, url, ua, version FROM client_errors ORDER BY id DESC LIMIT 50').all(),
    backups: listBackups(DATA_DIR),
    money: moneyReport(db), growth: growthReport(db),
    ai: aiConfig().enabled, mail: mailConfigured(),
  })
})

route('GET', /^\/api\/admin\/backup\/(fitflow-\d{4}-\d{2}-\d{2}\.db)$/, async (req, res, match) => {
  const actor=requireAdmin(req)
  audit(db,actor.id,'download_backup',match[1])
  const file = listBackups(DATA_DIR).find((b) => b.name === match[1])
  if (!file) throw new HttpError(404, 'Backup not found.')
  res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${file.name}"`, 'Content-Length': file.size, 'Cache-Control': 'no-store' })
  createReadStream(join(DATA_DIR, 'backups', file.name)).pipe(res)
})

const BARCODE_TTL = 30 * 86400000
const BARCODE_MISS_TTL = 86400000

/** Open Food Facts lookup for one code. Returns the product, null if unknown, or throws if the service is down. */
async function fetchProduct(code) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_en,product_name_zh,brands,serving_quantity,nutriments`, {
    headers: { 'User-Agent': 'OakiFit/4.4 (fitness tracker)' }, signal: AbortSignal.timeout(10000),
  }).catch(() => undefined)
  if (!r || r.status >= 500) throw new HttpError(502, 'The food database is not responding. Try again or enter it manually.')
  const body = await r.json().catch(() => ({}))
  const p = body?.product
  const n = p?.nutriments || {}
  const kcal = Number(n['energy-kcal_100g'] ?? (n['energy_100g'] ? n['energy_100g'] / 4.184 : NaN))
  if (!p || !Number.isFinite(kcal)) return null
  return {
    code,
    name: String(p.product_name_en || p.product_name || p.product_name_zh || 'Unnamed product').slice(0, 80),
    brand: p.brands ? String(p.brands).split(',')[0].trim().slice(0, 40) : undefined,
    servingGrams: Number(p.serving_quantity) > 0 && Number(p.serving_quantity) < 2000 ? Math.round(Number(p.serving_quantity)) : undefined,
    per100: { kcal: Math.round(kcal), protein: r1(n.proteins_100g), carbs: r1(n.carbohydrates_100g), fat: r1(n.fat_100g) },
  }
}

const NOT_FOUND = 'Product not found or has no nutrition data. Enter it manually.'

/** Latest label a user typed in for this code (shared with everyone, marked as community data). */
function communityProduct(code) {
  const row = db.prepare('SELECT data FROM barcode_contrib WHERE code = ? ORDER BY created_at DESC LIMIT 1').get(code)
  return row ? { ...JSON.parse(row.data), code, community: true } : undefined
}

route('GET', /^\/api\/food\/barcode\/(\d{8,14})$/, async (req, res, match) => {
  const code = match[1]
  const cached = db.prepare('SELECT data, fetched_at FROM barcode_cache WHERE code = ?').get(code)
  if (cached && cached.fetched_at > now() - (cached.data ? BARCODE_TTL : BARCODE_MISS_TTL)) {
    if (!cached.data) { const c = communityProduct(code); if (c) return json(res, 200, { product: c }); throw new HttpError(404, NOT_FOUND) }
    return json(res, 200, { product: JSON.parse(cached.data) })
  }
  if (!barcodeLimit(clientIp(req))) throw new HttpError(429, 'Too many lookups. Try again later.')
  // UPC-A (12 digits) is stored as EAN-13 with a leading zero, and the reverse.
  const variants = [code, code.length === 12 ? `0${code}` : code.length === 13 && code.startsWith('0') ? code.slice(1) : undefined].filter(Boolean)
  let product = null
  try {
    for (const v of variants) { product = await fetchProduct(v); if (product) break }
  } catch (err) {
    // Food database down: a label typed in by a user is better than nothing.
    const c = communityProduct(code)
    if (c) return json(res, 200, { product: c })
    throw err
  }
  if (product) product.code = code
  db.prepare('INSERT INTO barcode_cache (code, data, fetched_at) VALUES (?, ?, ?) ON CONFLICT(code) DO UPDATE SET data = excluded.data, fetched_at = excluded.fetched_at').run(code, product ? JSON.stringify(product) : null, now())
  countEvent(product ? 'barcode_hit' : 'barcode_miss')
  if (!product) { const c = communityProduct(code); if (c) return json(res, 200, { product: c }); throw new HttpError(404, NOT_FOUND) }
  json(res, 200, { product })
})

const contribLimit = limiter(30, 24 * 60 * 60 * 1000)

/** Add a product from its nutrition label, so the next person who scans it finds it. */
route('POST', /^\/api\/food\/barcode\/(\d{8,14})$/, async (req, res, match) => {
  const user = requireUser(req)
  if (!contribLimit(user.id)) throw new HttpError(429, 'Too many products added today. Try again tomorrow.')
  const body = await readJson(req, 10_000)
  const name = String(body.name || '').trim().slice(0, 80)
  const per = body.per100 || {}
  const v = { kcal: Math.round(Number(per.kcal)), protein: r1(per.protein), carbs: r1(per.carbs), fat: r1(per.fat) }
  if (!name) throw new HttpError(400, 'Enter the product name.')
  if (!(v.kcal >= 0 && v.kcal <= 900) || [v.protein, v.carbs, v.fat].some((x) => !(x >= 0 && x <= 100)) || v.protein + v.carbs + v.fat > 100.5) throw new HttpError(400, 'Those numbers do not look like a per-100 g label. Check them and try again.')
  const implied = v.protein * 4 + v.carbs * 4 + v.fat * 9
  if (v.kcal >= 20 && Math.abs(implied - v.kcal) > Math.max(40, v.kcal * 0.35)) throw new HttpError(400, 'Calories and macros do not match. Check the label and try again.')
  const servingGrams = Number(body.servingGrams) > 0 && Number(body.servingGrams) < 2000 ? Math.round(Number(body.servingGrams)) : undefined
  const product = { code: match[1], name, brand: body.brand ? String(body.brand).trim().slice(0, 40) : undefined, servingGrams, per100: v }
  db.prepare('INSERT INTO barcode_contrib (code, user_id, data, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(code, user_id) DO UPDATE SET data = excluded.data, created_at = excluded.created_at').run(match[1], user.id, JSON.stringify(product), now())
  countEvent('barcode_contrib')
  json(res, 200, { product: { ...product, community: true } })
})
const r1 = (v) => Math.round((Number(v) || 0) * 10) / 10

// ---------- static files ----------
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
/** Operator details shown in the terms and privacy policy (LEGAL_NAME, SUPPORT_EMAIL, LEGAL_ADDRESS). */
const LEGAL_CONTACT = (() => {
  const { LEGAL_NAME: name, SUPPORT_EMAIL: email, LEGAL_ADDRESS: address } = process.env
  if (!name && !email) return ''
  return [name && esc(name), address && esc(address), email && `<a href="mailto:${esc(email)}">${esc(email)}</a>`].filter(Boolean).join(' · ')
})()
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' }
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.svg', '.json', '.webmanifest', '.txt'])
const fileCache = new Map()

function loadFile(path) {
  const stat = statSync(path)
  const cached = fileCache.get(path)
  if (cached && cached.mtime === stat.mtimeMs) return cached
  const ext = extname(path)
  let body = readFileSync(path)
  if (ext === '.html' && LEGAL_CONTACT) body = Buffer.from(body.toString('utf8').replace(/<!--LEGAL-->[\s\S]*?<!--\/LEGAL-->/g, LEGAL_CONTACT))
  const entry = { body, gz: COMPRESSIBLE.has(ext) && body.length > 1024 ? gzipSync(body) : undefined, type: MIME[ext] || 'application/octet-stream', mtime: stat.mtimeMs, etag: `"${sha256(body).slice(0, 16)}"` }
  fileCache.set(path, entry)
  return entry
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname)
  const target = normalize(join(STATIC_DIR, rel))
  if (!target.startsWith(STATIC_DIR)) { res.writeHead(400); return res.end() }
  let path = target
  const isFile = existsSync(path) && statSync(path).isFile()
  if (!isFile) {
    if (extname(rel)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found') }
    path = join(STATIC_DIR, 'index.html') // SPA fallback
    rel = '/index.html'
  }
  if (!existsSync(path)) { res.writeHead(503, { 'Content-Type': 'text/plain' }); return res.end('Web app not built') }
  const file = loadFile(path)
  const cache = rel.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'
  const headers = { 'Content-Type': file.type, 'Cache-Control': cache, ETag: file.etag, Vary: 'Accept-Encoding' }
  if (req.headers['if-none-match'] === file.etag) { res.writeHead(304, headers); return res.end() }
  const gzip = file.gz && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))
  res.writeHead(200, { ...headers, ...(gzip ? { 'Content-Encoding': 'gzip' } : {}), 'Content-Length': (gzip ? file.gz : file.body).length })
  res.end(req.method === 'HEAD' ? undefined : gzip ? file.gz : file.body)
}

// ---------- server ----------
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
}

const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v)
  const url = new URL(req.url || '/', 'http://local')
  const origin = String(req.headers.origin || '')
  const isApi = url.pathname.startsWith('/api/')
  if (isApi && origin && (NATIVE_ORIGINS.includes(origin) || EXTRA_ORIGINS.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
    res.setHeader('Access-Control-Max-Age', '86400')
  }
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }
  try {
    for (const r of routes) {
      const match = r.method === req.method && url.pathname.match(r.pattern)
      if (match) return await r.handler(req, res, match, url)
    }
    if (isApi) throw new HttpError(404, 'Not found.')
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed.')
    serveStatic(req, res, url.pathname)
  } catch (err) {
    const status = err instanceof HttpError ? err.status : err?.status && err.status >= 400 && err.status < 600 ? err.status : 500
    if (status >= 500 && !(err?.expose)) { try { countEvent('server_error') } catch { /* db unavailable */ } }
    if (status >= 500) console.error(`[${new Date().toISOString()}] ${req.method} ${url.pathname}`, err?.message || err)
    if (!res.headersSent) json(res, status, { error: status >= 500 && !(err instanceof HttpError) && !err?.expose ? 'Something went wrong. Please try again.' : err.message, ...(err?.code ? { code: err.code } : {}) })
    else res.end()
  }
})

// Expire old sessions once an hour.
setInterval(() => db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now()), 3600_000).unref()

server.requestTimeout = 120_000
server.listen(PORT, () => {
  const cfg = aiConfig()
  console.log(`okifit ${APP_VERSION} listening on :${PORT} · data ${DATA_DIR} · billing ${billingConfigured() ? 'on' : 'off'} · AI ${cfg.enabled ? `on (${cfg.model}${cfg.vision ? `, vision ${cfg.visionModel}` : ''})` : 'off'} · mail ${mailConfigured() ? 'on' : 'off'} · family ${FAMILY_EXTRA + 1} · legal ${LEGAL_CONTACT ? 'set' : 'NOT SET'} · admins ${ADMIN_EMAILS.size}`)
})

const shutdown = () => { server.close(() => { db.close(); process.exit(0) }); setTimeout(() => process.exit(0), 5000).unref() }
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
