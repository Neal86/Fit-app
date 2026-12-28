// Integration tests: real server on a random port, temp database, mock AI provider.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractJson } from './ai.mjs'
import { DatabaseSync } from 'node:sqlite'
import { createHash, createHmac } from 'node:crypto'

const dataDir = mkdtempSync(join(tmpdir(), 'fitflow-test-'))
let server, mockAi, base
let serverOut = ''
const port = 34000 + Math.floor(Math.random() * 1000)

const reply = (content) => JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 1000, completion_tokens: 200 } })

before(async () => {
  mockAi = http.createServer((req, res) => {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      const sys = JSON.parse(body).messages[0].content
      res.writeHead(200, { 'Content-Type': 'application/json' })
      if (sys.includes('nutrition facts labels')) return res.end(reply(JSON.parse(body).messages[1].content[1].image_url.url.endsWith('Tk9MQUJFTA==') ? '{"found":false}' : '{"found":true,"name":"Oat Bar","brand":"Acme","servingGrams":40,"per100":{"kcal":420,"protein":9,"carbs":62,"fat":15},"confidence":"high"}'))
      if (sys.includes('nutrition analyst')) return res.end(reply('```json\n{"items":[{"name":"Rice","grams":150,"kcal":195,"protein":4,"carbs":43,"fat":0.4}]}\n```'))
      if (sys.includes('weekly training plan')) return res.end(reply('Sure! {"summary":"ok","workouts":[{"day":"Monday","title":"A","kind":"strength","duration":40,"description":"x","exercises":[{"name":"Push-ups","sets":3,"reps":"10","restSeconds":60}]}]}'))
      res.end(reply('Keep going!'))
    })
  }).listen(0)
  await new Promise((r) => mockAi.once('listening', r))
  server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', fileURLToPath(new URL('./index.mjs', import.meta.url))], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, ADMIN_EMAILS: 'admin@example.com', SUPPORT_EMAIL:'support@example.com', LEGAL_NAME:'', LEGAL_ADDRESS:'', SMTP_URL: '', FREE_AI_WEEKLY: '3', STRIPE_WEBHOOK_SECRET: 'whsec_test', STRIPE_PRICE_FAMILY: 'price_family', PRO_EMAILS: 'comp@example.com', PRO_AI_DAILY: '4', AUTH_RATE_LIMIT: '100', AI_PRICE_IN: '1', AI_PRICE_OUT: '2', AI_BASE_URL: `http://127.0.0.1:${mockAi.address().port}/v1`, AI_API_KEY: 'test', AI_MODEL: 'mock' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  await new Promise((resolve) => server.stdout.on('data', (d) => { serverOut += String(d); if (String(d).includes('listening')) resolve() }))
  base = `http://127.0.0.1:${port}`
})

after(async () => {
  if (server && server.exitCode === null && server.signalCode === null) {
    const exited = once(server, 'exit')
    server.kill()
    await exited
  }
  mockAi?.close()
  rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 })
})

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
  const p1 = await call('/api/sync', { method: 'POST', token, body: { baseRev: 0, settings: settings(10), records: [food('a'), food('b')] } })
  assert.equal(p1.body.rev, 1)
  const conflict = await call('/api/sync', { method: 'POST', token, body: { baseRev: 0, settings: settings(5), records: [food('new')] } })
  assert.equal(conflict.status, 409, 'stale settings reject the whole batch')
  const p2 = await call('/api/sync', { method: 'POST', token, body: { baseRev: 1, records: [food('b', 250), { coll: 'foodLog', id: 'a', data: null }] } })
  assert.equal(p2.body.rev, 2)
  assert.equal(p2.body.settingsApplied, false, 'record-only push leaves settings unchanged')
  const delta = await call('/api/sync?since=1', { token })
  assert.equal(delta.body.settings, undefined)
  assert.deepEqual(delta.body.records.map((r) => [r.id, r.data?.kcal ?? null]).sort(), [['a', null], ['b', 250]])
  const full = await call('/api/sync?since=0', { token })
  assert.equal(full.body.settings.data.profile.name, 'T10')
  assert.equal((await call('/api/sync', { method: 'POST', token, body: { records: [{ coll: 'nope', id: 'x', data: {} }] } })).status, 400)

  // Disabled email never prints credential-bearing links. Seed a test-only reset token.
  assert.equal((await call('/api/auth/forgot', { method: 'POST', body: { email } })).status, 200)
  assert.ok(!/reset-password\?token=/.test(serverOut), 'no reset token in logs')
  const fixture = new DatabaseSync(join(dataDir,'fitflow.db'))
  const owner = fixture.prepare('SELECT id FROM users WHERE email=?').get(email)
  const resetToken='test-reset-owner'
  fixture.prepare('INSERT INTO tokens (token_hash,user_id,kind,expires_at) VALUES (?,?,?,?)').run(createHash('sha256').update(resetToken).digest('hex'),owner.id,'reset',Date.now()+60000)
  fixture.close()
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

test('nutrition label photo is read into per-100 g values (FIT-PEER-07)', async () => {
  const { body } = await call('/api/auth/register', { method: 'POST', body: { email: `label${Date.now()}@example.com`, password: 'password123' } })
  const ok = await call('/api/ai/food', { method: 'POST', token: body.token, body: { mode: 'label', image: 'data:image/jpeg;base64,AAAA', lang: 'en' } })
  assert.equal(ok.status, 200)
  assert.deepEqual(ok.body.label.per100, { kcal: 420, protein: 9, carbs: 62, fat: 15 })
  assert.equal(ok.body.label.servingGrams, 40)
  assert.equal(ok.body.label.name, 'Oat Bar')
  assert.equal(ok.body.label.mismatch, false)
  const none = await call('/api/ai/food', { method: 'POST', token: body.token, body: { mode: 'label', image: 'data:image/jpeg;base64,Tk9MQUJFTA==' } })
  assert.equal(none.status, 422)
  assert.equal((await call('/api/ai/food', { method: 'POST', token: body.token, body: { mode: 'label' } })).status, 400)
})

test('telemetry, admin stats and backups', async () => {
  assert.equal((await call('/api/telemetry', { method: 'POST', body: { events: ['app_open', 'app_open', 'bogus'], error: { message: 'Boom', stack: 'at x', url: 'http://h/p?secret=1', version: '4.1.0' } } })).status, 202)
  const user = await call('/api/auth/register', { method: 'POST', body: { email: `u${Date.now()}@example.com`, password: 'password123' } })
  assert.equal((await call('/api/admin/stats', { token: user.body.token })).status, 403)
  const admin = await call('/api/auth/register', { method: 'POST', body: { email: 'admin@example.com', password: 'password123' } })
  assert.equal(admin.body.admin, false)
  assert.equal((await call('/api/admin/stats', {token:admin.body.token})).status,403)
  const fixture = new DatabaseSync(join(dataDir,'fitflow.db'))
  const id = fixture.prepare('SELECT id FROM users WHERE email=?').get('admin@example.com').id
  fixture.prepare('INSERT INTO tokens (token_hash,user_id,kind,expires_at) VALUES (?,?,?,?)').run(createHash('sha256').update('test-admin-reset').digest('hex'),id,'reset',Date.now()+60000)
  fixture.close()
  const reset=await call('/api/auth/reset',{method:'POST',body:{token:'test-admin-reset',password:'password123'}})
  assert.equal(reset.body.admin,true)
  assert.equal((await call('/api/me',{token:admin.body.token})).status,401)
  admin.body.token=reset.body.token
  const stats = await call('/api/admin/stats', { token: admin.body.token })
  assert.equal(stats.status, 200)
  const launch=await call('/api/admin/launch',{token:admin.body.token})
  assert.equal(launch.body.checks.find(c=>c.name==='Legal contact').configured,false,'support email alone is not complete legal information')
  assert.ok(stats.body.users.total >= 2)
  assert.equal(stats.body.events.find((e) => e.name === 'app_open').count, 2)
  assert.ok(!stats.body.events.some((e) => e.name === 'bogus'))
  assert.equal(stats.body.errors[0].message, 'app: Error', 'untrusted free-form messages normalized')
  for (const field of ['stack','url','ua']) assert.equal(stats.body.errors[0][field], null, 'diagnostics exclude ' + field)
  assert.equal(stats.body.errors[0].version, '4.1.0')
  assert.equal(stats.body.backups.length, 1)
  const dl = await fetch(`${base}/api/admin/backup/${stats.body.backups[0].name}`, { headers: { Authorization: `Bearer ${admin.body.token}` } })
  assert.equal(dl.status, 200)
  assert.equal(Buffer.from(await dl.arrayBuffer()).subarray(0, 15).toString(), 'SQLite format 3')
})

const signed = (payload, secret = 'whsec_test', t = Math.floor(Date.now() / 1000)) => {
  const raw = JSON.stringify(payload)
  return { raw, sig: `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}` }
}
const webhook = ({ raw, sig }) => fetch(`${base}/api/stripe/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': sig }, body: raw })

test('free AI quota, Pro via webhook, comp accounts', async () => {
  const { body } = await call('/api/auth/register', { method: 'POST', body: { email: `q${Date.now()}@example.com`, password: 'password123' } })
  const token = body.token
  const me0 = await call('/api/me', { token })
  assert.deepEqual([me0.body.plan.pro, me0.body.plan.aiLimit, me0.body.plan.aiUsed, me0.body.plan.trialAvailable], [false, 3, 0, true])
  for (let i = 0; i < 3; i++) assert.equal((await call('/api/ai/food', { method: 'POST', token, body: { text: 'rice' } })).status, 200)
  const blocked = await call('/api/ai/food', { method: 'POST', token, body: { text: 'rice' } })
  assert.equal(blocked.status, 402)
  assert.equal(blocked.body.code, 'ai_quota')

  const cfg = await call('/api/billing/config')
  assert.equal(cfg.body.enabled, false)
  assert.equal(cfg.body.prices.yearly.amount, 5999)
  assert.equal((await call('/api/billing/checkout', { method: 'POST', token, body: { plan: 'yearly' } })).status, 503)

  // Webhook: bad signature rejected, valid subscription event grants Pro.
  const end = Math.floor(Date.now() / 1000) + 7 * 86400
  const sub = { id: 'evt_1', created: 100, type: 'customer.subscription.created', data: { object: { id: 'sub_1', customer: 'cus_1', status: 'trialing', trial_end: end, metadata: { user_id: me0.body.id }, cancel_at_period_end: false, items: { data: [{ current_period_end: end, price: { recurring: { interval: 'year' } } }] } } } }
  assert.equal((await webhook({ raw: JSON.stringify(sub), sig: 't=1,v1=00' })).status, 400)
  assert.equal((await webhook(signed(sub, 'wrong'))).status, 400)
  assert.equal((await webhook(signed(sub))).status, 200)
  const me1 = (await call('/api/me', { token })).body.plan
  assert.deepEqual([me1.pro, me1.status, me1.plan, me1.trialAvailable, me1.aiLimit], [true, 'trialing', 'yearly', false, undefined])
  assert.equal((await call('/api/ai/food', { method: 'POST', token, body: { text: 'rice' } })).status, 200, 'Pro has no weekly cap')

  const cancel = structuredClone(sub)
  cancel.id = 'evt_cancel'
  cancel.created = 102
  cancel.type = 'customer.subscription.deleted'
  cancel.data.object.status = 'canceled'
  delete cancel.data.object.metadata
  assert.equal((await webhook(signed(cancel))).status, 200, 'found by customer id')
  assert.equal((await call('/api/me', { token })).body.plan.pro, false)

  for (const evt of [sub, { ...sub, id: 'evt_late', created: 101 }, { ...sub, id: 'evt_tie', created: 102 }]) {
    assert.equal((await webhook(signed(evt))).status, 200)
    assert.equal((await call('/api/me', { token })).body.plan.pro, false, 'no resurrection after cancellation')
  }
  const comp = await call('/api/auth/register', { method: 'POST', body: { email: 'comp@example.com', password: 'password123' } })
  const plan = (await call('/api/me', { token: comp.body.token })).body.plan
  assert.deepEqual([plan.status, plan.aiLimit, plan.aiDailyLimit], ['comp', undefined, 4])
  // Pro is unlimited within the fair-use ceiling.
  for (let i = 0; i < 4; i++) assert.equal((await call('/api/ai/coach', { method: 'POST', token: comp.body.token, body: { context: {}, messages: [{ role: 'user', content: 'hi' }] } })).status, 200)
  const capped = await call('/api/ai/coach', { method: 'POST', token: comp.body.token, body: { context: {}, messages: [{ role: 'user', content: 'hi' }] } })
  assert.deepEqual([capped.status, capped.body.code], [429, 'ai_fair_use'])
})

test('admin sees estimated AI spend', async () => {
  const admin = await call('/api/auth/register', { method: 'POST', body: { email: 'admin@example.com', password: 'password123' } })
  const token = admin.body?.token ?? (await call('/api/auth/login', { method: 'POST', body: { email: 'admin@example.com', password: 'password123' } })).body.token
  const { body } = await call('/api/admin/stats', { token })
  const mock = body.aiSpend.models.find((m) => m.model === 'mock')
  assert.ok(mock.calls >= 4)
  // 1000 in + 200 out per call at $1 / $2 per 1M tokens = $0.0014 per call
  assert.equal(mock.usd, Math.round(mock.calls * 0.0014 * 100) / 100)
})

test('family plan shares Pro by email', async () => {
  const stamp = Date.now()
  const owner = (await call('/api/auth/register', { method: 'POST', body: { email: `owner${stamp}@example.com`, password: 'password123' } })).body
  const ownerMe = (await call('/api/me', { token: owner.token })).body
  const memberEmail = `kid${stamp}@example.com`
  assert.equal((await call('/api/family', { method: 'POST', token: owner.token, body: { email: memberEmail } })).status, 403, 'needs a family plan')
  const end = Math.floor(Date.now() / 1000) + 365 * 86400
  const sub = { id: 'evt_f', type: 'customer.subscription.created', data: { object: { id: 'sub_f', customer: 'cus_f', status: 'active', metadata: { user_id: ownerMe.id }, cancel_at_period_end: false, items: { data: [{ current_period_end: end, price: { id: 'price_family', recurring: { interval: 'year' } } }] } } } }
  assert.equal((await webhook(signed(sub))).status, 200)
  const plan = (await call('/api/me', { token: owner.token })).body.plan
  assert.deepEqual([plan.pro, plan.plan, plan.family.members, plan.family.max], [true, 'family', [], 3])
  assert.equal((await call('/api/family', { method: 'POST', token: owner.token, body: { email: 'nope' } })).status, 400)
  const added = await call('/api/family', { method: 'POST', token: owner.token, body: { email: memberEmail.toUpperCase() } })
  assert.deepEqual(added.body.members, [memberEmail])
  const member = (await call('/api/auth/register', { method: 'POST', body: { email: memberEmail, password: 'password123' } })).body
  const mp = (await call('/api/me', { token: member.token })).body.plan
  assert.deepEqual([mp.pro, mp.status, mp.familyOwner, mp.aiLimit], [true, 'family', `owner${stamp}@example.com`, undefined])
  assert.equal((await call('/api/family', { method: 'POST', token: member.token, body: { email: 'x@example.com' } })).status, 403, 'members cannot add people')
  assert.deepEqual((await call(`/api/family/${encodeURIComponent(memberEmail)}`, { method: 'DELETE', token: owner.token })).body.members, [])
  assert.equal((await call('/api/me', { token: member.token })).body.plan.pro, false)
})

test('community barcode labels', async () => {
  const { body } = await call('/api/auth/register', { method: 'POST', body: { email: `bc${Date.now()}@example.com`, password: 'password123' } })
  const label = { name: 'Shin Ramyun', brand: 'Nongshim', servingGrams: 120, per100: { kcal: 433, protein: 8.3, carbs: 65, fat: 15.8 } }
  assert.equal((await call('/api/food/barcode/8801043014809', { method: 'POST', body: label })).status, 401)
  assert.equal((await call('/api/food/barcode/8801043014809', { method: 'POST', token: body.token, body: { ...label, per100: { kcal: 900, protein: 1, carbs: 1, fat: 1 } } })).status, 400, 'macros must match calories')
  const ok = await call('/api/food/barcode/8801043014809', { method: 'POST', token: body.token, body: label })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.product.community, true)
  assert.equal(ok.body.product.per100.kcal, 433)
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

test('social API authentication, invite attribution, opt-in and deletion', async () => {
  assert.equal((await call('/api/social')).status,401)
  const a=await call('/api/auth/register',{method:'POST',body:{email:'social-a@example.com',password:'correct horse'}})
  const token=a.body.token
  const before=await call('/api/social',{token})
  assert.equal(before.body.optedIn,false)
  const b=await call('/api/auth/register',{method:'POST',body:{email:'social-b@example.com',password:'correct horse',referral:before.body.inviteCode}})
  assert.equal((await call('/api/social',{token})).body.invited,1)
  assert.equal((await call('/api/social',{method:'PUT',token,body:{nickname:'Runner',optedIn:true}})).status,200)
  const record={coll:'logs',id:'social-session',data:{completedAt:new Date().toISOString(),duration:20,completedExerciseIds:['squat']}}
  await call('/api/sync',{method:'POST',token,body:{records:[record]}})
  const board=(await call('/api/social',{token})).body.leaderboard
  assert.equal(board.mine.days,1)
  await call('/api/account',{method:'DELETE',token,body:{password:'correct horse'}})
  assert.equal((await call('/api/social',{token:b.body.token})).body.leaderboard.entries.some(x=>x.nickname==='Runner'),false)
  assert.equal((await call('/api/native-billing/sync',{method:'POST',body:{pro:true,userId:'other'}})).status,401)
  assert.equal((await call('/api/revenuecat/webhook',{method:'POST',body:{event:{app_user_id:'other'}}})).status,503)
})
