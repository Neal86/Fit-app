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
    env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, AI_BASE_URL: `http://127.0.0.1:${mockAi.address().port}/v1`, AI_API_KEY: 'test', AI_MODEL: 'mock' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  await new Promise((resolve) => server.stdout.on('data', (d) => { if (String(d).includes('listening')) resolve() }))
  base = `http://127.0.0.1:${port}`
})

after(() => { server?.kill(); mockAi?.close(); rmSync(dataDir, { recursive: true, force: true }) })

const call = async (path, { method = 'GET', token, body } = {}) => {
  const res = await fetch(base + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
  return { status: res.status, body: await res.json().catch(() => undefined), headers: res.headers }
}

const state = (n) => ({ version: 3, updatedAt: n, profile: { name: 'T' }, workouts: [], logs: [] })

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
  const token = login.body.token

  assert.deepEqual((await call('/api/state', { token })).body, { state: null, version: 0 })
  assert.equal((await call('/api/state', { method: 'PUT', token, body: { state: state(1), baseVersion: 0 } })).body.version, 1)
  assert.equal((await call('/api/state', { method: 'PUT', token, body: { state: state(2), baseVersion: 0 } })).status, 409)
  assert.equal((await call('/api/state', { method: 'PUT', token, body: { state: { bad: true }, baseVersion: 1 } })).status, 400)
  const got = await call('/api/state', { token })
  assert.equal(got.body.version, 1)
  assert.equal(got.body.state.updatedAt, 1)

  assert.equal((await call('/api/state')).status, 401)
  assert.equal((await call('/api/account', { method: 'DELETE', token, body: { password: 'nope' } })).status, 403)
  assert.equal((await call('/api/account', { method: 'DELETE', token, body: { password: 'correct horse' } })).status, 200)
  assert.equal((await call('/api/state', { token })).status, 401)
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
