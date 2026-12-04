// Integration tests: real server on a random port, temp database, mock AI provider.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractJson } from './ai.mjs'

const dataDir = mkdtempSync(join(tmpdir(), 'fitflow-test-'))
let server, mockAi, base
let serverOut = ''
const port = 34000 + Math.floor(Math.random() * 1000)

const reply = (content) => JSON.stringify({ choices: [{ message: { content } }] })

before(async () => {
  mockAi = http.createServer((req, res) => {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      const sys = JSON.parse(body).messages[0].content
      res.writeHead(200, { 'Content-Type': 'application/json' })
      if (sys.includes('nutrition analyst')) return res.end(reply('```json\n{"items":[{"name":"Rice","grams":150,"kcal":195,"protein":4,"carbs":43,"fat":0.4}]}\n```'))
      if (sys.includes('weekly training plan')) return res.end(reply('Sure! {"summary":"ok","workouts":[{"day":"Monday","title":"A","kind":"strength","duration":40,"description":"x","exercises":[{"name":"Push-ups","sets":3,"reps":"10","restSeconds":60}]}]}'))
      res.end(reply('Keep going!'))
    })
  }).listen(0)
  await new Promise((r) => mockAi.once('listening', r))
  server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', fileURLToPath(new URL('./index.mjs', import.meta.url))], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, ADMIN_EMAILS: 'admin@example.com', SMTP_URL: '', AI_BASE_URL: `http://127.0.0.1:${mockAi.address().port}/v1`, AI_API_KEY: 'test', AI_MODEL: 'mock' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  await new Promise((resolve) => server.stdout.on('data', (d) => { serverOut += String(d); if (String(d).includes('listening')) resolve() }))
  base = `http://127.0.0.1:${port}`
})

after(() => { server?.kill(); mockAi?.close(); rmSync(dataDir, { recursive: true, force: true }) })

const call = async (path, { method = 'GET', token, body } = {}) => {
  const res = await fetch(base + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
  return { status: res.status, body: await res.json().catch(() => undefined), headers: res.headers }
}

const settings = (n) => ({ data: { profile: { name: 'T' + n }, preferences: {}, workouts: [], planSource: 'generated' }, updatedAt: n })
const food = (id, kcal = 100) => ({ coll: 'foodLog', id, data: { id, date: '2026-12-01', kcal } })

test('health check', async () => {
  const res = await fetch(`${base}/healthz`)
  assert.equal(res.status, 200)
})

test('register, login, sync with optimistic concurrency, delete account', async () => {
  const email = `user${Date.now()}@example.com`
  const reg = await call('/api/auth/register', { method: 'POST', body: { email, password: 'correct horse' } })
  assert.equal(reg.status, 201)
  assert.equal((await call('/api/auth/register', { method: 'POST', body: { email, password: 'correct horse' } })).status, 409)
  assert.equal((await call('/api/auth/login', { method: 'POST', body: { email, password: 'wrong password' } })).status, 401)
  const login = await call('/api/auth/login', { method: 'POST', body: { email: email.toUpperCase(), password: 'correct horse' } })
  assert.equal(login.status, 200)
  let token = login.body.token

  // Record-level sync between two devices.
  const empty = await call('/api/sync?since=0', { token })
  assert.equal(empty.body.rev, 0)
  assert.deepEqual(empty.body.records, [])
  const p1 = await call('/api/sync', { method: 'POST', token, body: { settings: settings(10), records: [food('a'), food('b')] } })
  assert.equal(p1.body.rev, 1)
  const p2 = await call('/api/sync', { method: 'POST', token, body: { settings: settings(5), records: [food('b', 250), { coll: 'foodLog', id: 'a', data: null }] } })
  assert.equal(p2.body.rev, 2)
  assert.equal(p2.body.settingsApplied, false, 'older settings must not overwrite newer ones')
  const delta = await call('/api/sync?since=1', { token })
  assert.equal(delta.body.settings, undefined)
  assert.deepEqual(delta.body.records.map((r) => [r.id, r.data?.kcal ?? null]).sort(), [['a', null], ['b', 250]])
  const full = await call('/api/sync?since=0', { token })
  assert.equal(full.body.settings.data.profile.name, 'T10')
  assert.equal((await call('/api/sync', { method: 'POST', token, body: { records: [{ coll: 'nope', id: 'x', data: {} }] } })).status, 400)

  // Password reset (mail disabled → link goes to the server log).
  assert.equal((await call('/api/auth/forgot', { method: 'POST', body: { email } })).status, 200)
  await new Promise((r) => setTimeout(r, 100))
  const resetToken = /reset-password\?token=([\w-]+)/.exec(serverOut)?.[1]
  assert.ok(resetToken, 'reset link logged')
  assert.equal((await call('/api/auth/reset', { method: 'POST', body: { token: resetToken, password: 'short' } })).status, 400)
  const reset = await call('/api/auth/reset', { method: 'POST', body: { token: resetToken, password: 'new password 1' } })
  assert.equal(reset.status, 200)
  assert.equal((await call('/api/sync?since=0', { token })).status, 401, 'old sessions revoked after reset')
  assert.equal((await call('/api/auth/reset', { method: 'POST', body: { token: resetToken, password: 'new password 2' } })).status, 400, 'token single use')
  token = reset.body.token
  const me = await call('/api/me', { token })
  assert.deepEqual([me.body.verified, me.body.admin, me.body.mail], [true, false, false])

  assert.equal((await call('/api/sync')).status, 401)
  assert.equal((await call('/api/account', { method: 'DELETE', token, body: { password: 'nope' } })).status, 403)
  assert.equal((await call('/api/account', { method: 'DELETE', token, body: { password: 'new password 1' } })).status, 200)
  assert.equal((await call('/api/sync', { token })).status, 401)
})

test('AI endpoints require sign-in and return sanitised data', async () => {
  assert.deepEqual((await call('/api/ai/status')).body, { enabled: true, vision: true })
  assert.equal((await call('/api/ai/food', { method: 'POST', body: { text: 'rice' } })).status, 401)
  const { body } = await call('/api/auth/register', { method: 'POST', body: { email: `ai${Date.now()}@example.com`, password: 'password123' } })
  const food = await call('/api/ai/food', { method: 'POST', token: body.token, body: { text: '1 cup rice' } })
  assert.equal(food.status, 200)
  assert.equal(food.body.items[0].name, 'Rice')
  const plan = await call('/api/ai/plan', { method: 'POST', token: body.token, body: { context: {}, request: '' } })
  assert.equal(plan.body.workouts[0].exercises[0].name, 'Push-ups')
  const coach = await call('/api/ai/coach', { method: 'POST', token: body.token, body: { context: {}, messages: [{ role: 'user', content: 'hi' }] } })
  assert.equal(coach.body.reply, 'Keep going!')
  assert.equal((await call('/api/ai/food', { method: 'POST', token: body.token, body: { image: 'data:text/html;base64,AAAA' } })).status, 400)
})

test('telemetry, admin stats and backups', async () => {
  assert.equal((await call('/api/telemetry', { method: 'POST', body: { events: ['app_open', 'app_open', 'bogus'], error: { message: 'Boom', stack: 'at x', url: 'http://h/p?secret=1', version: '4.1.0' } } })).status, 202)
  const user = await call('/api/auth/register', { method: 'POST', body: { email: `u${Date.now()}@example.com`, password: 'password123' } })
  assert.equal((await call('/api/admin/stats', { token: user.body.token })).status, 403)
  const admin = await call('/api/auth/register', { method: 'POST', body: { email: 'admin@example.com', password: 'password123' } })
  assert.equal(admin.body.admin, true)
  const stats = await call('/api/admin/stats', { token: admin.body.token })
  assert.equal(stats.status, 200)
  assert.ok(stats.body.users.total >= 2)
  assert.equal(stats.body.events.find((e) => e.name === 'app_open').count, 2)
  assert.ok(!stats.body.events.some((e) => e.name === 'bogus'))
  assert.equal(stats.body.errors[0].message, 'Boom')
  assert.equal(stats.body.errors[0].url, 'http://h/p', 'query strings are stripped')
  assert.equal(stats.body.backups.length, 1)
  const dl = await fetch(`${base}/api/admin/backup/${stats.body.backups[0].name}`, { headers: { Authorization: `Bearer ${admin.body.token}` } })
  assert.equal(dl.status, 200)
  assert.equal(Buffer.from(await dl.arrayBuffer()).subarray(0, 15).toString(), 'SQLite format 3')
})

test('security headers and API 404', async () => {
  const res = await call('/api/nope')
  assert.equal(res.status, 404)
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/)
})

test('extractJson handles fences and prose', () => {
  assert.deepEqual(extractJson('Here you go:\n```json\n{"a":{"b":"}"}}\n```'), { a: { b: '}' } })
  assert.equal(extractJson('no json'), undefined)
})
