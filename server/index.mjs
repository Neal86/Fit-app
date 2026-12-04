// FitFlow API + static web server. Zero runtime dependencies (Node 22+, built-in SQLite).
import http from 'node:http'
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash, randomUUID } from 'node:crypto'
import { promisify } from 'node:util'
import { gzipSync } from 'node:zlib'
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openDatabase } from './db.mjs'
import { aiConfig, estimateFood, coachReply, buildPlan } from './ai.mjs'

const scrypt = promisify(scryptCb)
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const PORT = Number(process.env.PORT || 3000)
const STATIC_DIR = resolve(process.env.STATIC_DIR || join(ROOT, 'dist'))
const DATA_DIR = resolve(process.env.DATA_DIR || join(ROOT, 'data'))
const SESSION_DAYS = 90
const EXTRA_ORIGINS = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
// Capacitor native shells load from these origins.
const NATIVE_ORIGINS = ['capacitor://localhost', 'https://localhost', 'http://localhost']

mkdirSync(DATA_DIR, { recursive: true })
const db = openDatabase(join(DATA_DIR, 'fitflow.db'))

// ---------- helpers ----------
class HttpError extends Error { constructor(status, message) { super(message); this.status = status } }
const sha256 = (s) => createHash('sha256').update(s).digest('hex')
const now = () => Date.now()

function json(res, status, body, extraHeaders = {}) {
  const payload = JSON.stringify(body)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders })
  res.end(payload)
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
const authLimit = limiter(10, 15 * 60 * 1000)
const aiLimit = limiter(Number(process.env.AI_HOURLY_LIMIT || 40), 60 * 60 * 1000)
const barcodeLimit = limiter(60, 60 * 60 * 1000)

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
  const row = db.prepare('SELECT s.user_id AS id, s.expires_at, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?').get(sha256(token))
  if (!row || row.expires_at < now()) throw new HttpError(401, 'Your session expired. Please sign in again.')
  return { id: row.id, email: row.email, tokenHash: sha256(token) }
}

async function verifyPassword(user, password) {
  const { hash } = await hashPassword(String(password || ''), user.salt)
  const a = Buffer.from(hash, 'hex')
  const b = Buffer.from(user.pass_hash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

// ---------- routes ----------
const routes = []
const route = (method, pattern, handler) => routes.push({ method, pattern, handler })

route('GET', /^\/healthz$/, (_req, res) => { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok') })

route('POST', /^\/api\/auth\/register$/, async (req, res) => {
  if (!authLimit(`reg:${clientIp(req)}`)) throw new HttpError(429, 'Too many attempts. Try again later.')
  const { email, password } = await readJson(req, 10_000)
  const normalized = String(email || '').trim().toLowerCase()
  if (!EMAIL_RE.test(normalized) || normalized.length > 200) throw new HttpError(400, 'Enter a valid email address.')
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) throw new HttpError(400, 'Password must be at least 8 characters.')
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(normalized)) throw new HttpError(409, 'An account with this email already exists. Sign in instead.')
  const { salt, hash } = await hashPassword(password)
  const id = randomUUID()
  db.prepare('INSERT INTO users (id, email, pass_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)').run(id, normalized, hash, salt, now())
  json(res, 201, { token: createSession(id), email: normalized })
})

route('POST', /^\/api\/auth\/login$/, async (req, res) => {
  const { email, password } = await readJson(req, 10_000)
  const normalized = String(email || '').trim().toLowerCase()
  if (!authLimit(`login:${clientIp(req)}:${normalized}`)) throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.')
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalized)
  // Always run the hash so response time does not reveal whether the email exists.
  const ok = user ? await verifyPassword(user, password) : (await hashPassword(String(password || '')), false)
  if (!ok) throw new HttpError(401, 'Email or password is incorrect.')
  json(res, 200, { token: createSession(user.id), email: user.email })
})

route('POST', /^\/api\/auth\/logout$/, async (req, res) => {
  const user = requireUser(req)
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(user.tokenHash)
  json(res, 200, { ok: true })
})

route('GET', /^\/api\/me$/, async (req, res) => {
  const user = requireUser(req)
  json(res, 200, { email: user.email })
})

route('DELETE', /^\/api\/account$/, async (req, res) => {
  const user = requireUser(req)
  const { password } = await readJson(req, 10_000)
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id)
  if (!row || !(await verifyPassword(row, password))) throw new HttpError(403, 'Password is incorrect.')
  db.exec('BEGIN')
  try {
    db.prepare('DELETE FROM states WHERE user_id = ?').run(user.id)
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id)
    db.prepare('DELETE FROM users WHERE id = ?').run(user.id)
    db.exec('COMMIT')
  } catch (err) { db.exec('ROLLBACK'); throw err }
  json(res, 200, { ok: true })
})

route('GET', /^\/api\/state$/, async (req, res) => {
  const user = requireUser(req)
  const row = db.prepare('SELECT data, version FROM states WHERE user_id = ?').get(user.id)
  json(res, 200, row ? { state: JSON.parse(row.data), version: row.version } : { state: null, version: 0 })
})

route('PUT', /^\/api\/state$/, async (req, res) => {
  const user = requireUser(req)
  const { state, baseVersion } = await readJson(req, 15 * 1024 * 1024)
  if (!state || typeof state !== 'object' || state.version !== 3 || typeof state.profile !== 'object' || !Array.isArray(state.workouts)) throw new HttpError(400, 'Invalid app state.')
  const row = db.prepare('SELECT version FROM states WHERE user_id = ?').get(user.id)
  const current = row?.version ?? 0
  if (Number(baseVersion) !== current) return json(res, 409, { error: 'The server has newer data.', version: current })
  const next = current + 1
  const data = JSON.stringify(state)
  if (row) db.prepare('UPDATE states SET data = ?, version = ?, updated_at = ? WHERE user_id = ? AND version = ?').run(data, next, now(), user.id, current)
  else db.prepare('INSERT INTO states (user_id, data, version, updated_at) VALUES (?, ?, ?, ?)').run(user.id, data, next, now())
  json(res, 200, { version: next })
})

route('GET', /^\/api\/ai\/status$/, (_req, res) => {
  const cfg = aiConfig()
  json(res, 200, { enabled: cfg.enabled, vision: cfg.vision })
})

function aiGuard(req) {
  const user = requireUser(req)
  if (!aiConfig().enabled) throw new HttpError(503, 'The AI coach is not configured on this server.')
  if (!aiLimit(user.id)) throw new HttpError(429, 'AI limit reached for this hour. Try again later.')
  return user
}

route('POST', /^\/api\/ai\/plan$/, async (req, res) => {
  aiGuard(req)
  const { context, request } = await readJson(req, 200_000)
  json(res, 200, await buildPlan(context, String(request || '').slice(0, 600)))
})

route('POST', /^\/api\/ai\/food$/, async (req, res) => {
  aiGuard(req)
  const { text, image } = await readJson(req, 8 * 1024 * 1024)
  if (image && (typeof image !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(image))) throw new HttpError(400, 'Unsupported image.')
  if (image && !aiConfig().vision) throw new HttpError(503, 'Photo recognition is not enabled on this server.')
  if (!image && (!text || String(text).trim().length < 2)) throw new HttpError(400, 'Describe what you ate.')
  json(res, 200, { items: await estimateFood({ text: text ? String(text).slice(0, 500) : undefined, image }) })
})

route('POST', /^\/api\/ai\/coach$/, async (req, res) => {
  aiGuard(req)
  const { context, messages } = await readJson(req, 300_000)
  if (!Array.isArray(messages) || !messages.length) throw new HttpError(400, 'No message.')
  const clean = messages.slice(-12).map((m) => ({ role: m?.role === 'assistant' ? 'assistant' : 'user', content: String(m?.content || '').slice(0, 2000) })).filter((m) => m.content)
  json(res, 200, { reply: await coachReply(context, clean) })
})

const barcodeCache = new Map()
route('GET', /^\/api\/food\/barcode\/(\d{8,14})$/, async (req, res, match) => {
  if (!barcodeLimit(clientIp(req))) throw new HttpError(429, 'Too many lookups. Try again later.')
  const code = match[1]
  const cached = barcodeCache.get(code)
  if (cached && cached.expires > now()) return json(res, 200, { product: cached.product })
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_en,brands,serving_quantity,nutriments`, {
    headers: { 'User-Agent': 'FitFlow/4.0 (fitness tracker)' }, signal: AbortSignal.timeout(10000),
  }).catch(() => undefined)
  if (!r) throw new HttpError(502, 'The food database is not responding. Try again or enter it manually.')
  const body = await r.json().catch(() => ({}))
  const p = body?.product
  const n = p?.nutriments || {}
  const kcal = Number(n['energy-kcal_100g'] ?? (n['energy_100g'] ? n['energy_100g'] / 4.184 : NaN))
  if (!p || !Number.isFinite(kcal)) throw new HttpError(404, 'Product not found or has no nutrition data. Enter it manually.')
  const product = {
    code,
    name: String(p.product_name_en || p.product_name || 'Unnamed product').slice(0, 80),
    brand: p.brands ? String(p.brands).split(',')[0].trim().slice(0, 40) : undefined,
    servingGrams: Number(p.serving_quantity) > 0 && Number(p.serving_quantity) < 2000 ? Math.round(Number(p.serving_quantity)) : undefined,
    per100: { kcal: Math.round(kcal), protein: r1(n.proteins_100g), carbs: r1(n.carbohydrates_100g), fat: r1(n.fat_100g) },
  }
  barcodeCache.set(code, { product, expires: now() + 86400000 })
  if (barcodeCache.size > 5000) barcodeCache.delete(barcodeCache.keys().next().value)
  json(res, 200, { product })
})
const r1 = (v) => Math.round((Number(v) || 0) * 10) / 10

// ---------- static files ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' }
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.svg', '.json', '.webmanifest', '.txt'])
const fileCache = new Map()

function loadFile(path) {
  const stat = statSync(path)
  const cached = fileCache.get(path)
  if (cached && cached.mtime === stat.mtimeMs) return cached
  const body = readFileSync(path)
  const ext = extname(path)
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
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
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
      if (match) return await r.handler(req, res, match)
    }
    if (isApi) throw new HttpError(404, 'Not found.')
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed.')
    serveStatic(req, res, url.pathname)
  } catch (err) {
    const status = err instanceof HttpError ? err.status : err?.status && err.status >= 400 && err.status < 600 ? err.status : 500
    if (status >= 500) console.error(`[${new Date().toISOString()}] ${req.method} ${url.pathname}`, err?.message || err)
    if (!res.headersSent) json(res, status, { error: status >= 500 && !(err instanceof HttpError) && !err?.expose ? 'Something went wrong. Please try again.' : err.message })
    else res.end()
  }
})

// Expire old sessions once an hour.
setInterval(() => db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now()), 3600_000).unref()

server.requestTimeout = 120_000
server.listen(PORT, () => {
  const cfg = aiConfig()
  console.log(`FitFlow listening on :${PORT} · data ${DATA_DIR} · AI ${cfg.enabled ? `on (${cfg.model}${cfg.vision ? `, vision ${cfg.visionModel}` : ''})` : 'off'}`)
})

const shutdown = () => { server.close(() => { db.close(); process.exit(0) }); setTimeout(() => process.exit(0), 5000).unref() }
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
