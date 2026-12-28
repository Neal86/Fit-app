import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { createHash, createHmac } from 'node:crypto'
import { crmSchema, crmConfigured, crmCustomer, crmEmit, crmFlush, startCrm } from './crm-events.mjs'

const ENV = {
  CRM_EVENTS_URL: 'https://crm.example.com/mail-center/events/fit',
  CRM_EVENT_SECRET: 's'.repeat(32),
  CRM_MODE: 'test',
}

function freshDb() {
  const db = new DatabaseSync(':memory:')
  crmSchema(db)
  return db
}

test('crmConfigured returns false, true or throws for invalid configuration', () => {
  assert.equal(crmConfigured({}), false)
  assert.equal(crmConfigured({ CRM_EVENTS_URL: '', CRM_EVENT_SECRET: '', CRM_MODE: '' }), false)
  assert.equal(crmConfigured(ENV), true)
  assert.equal(crmConfigured({ ...ENV, CRM_MODE: 'live' }), true)
  assert.throws(() => crmConfigured({ CRM_EVENTS_URL: ENV.CRM_EVENTS_URL }), /CRM events configuration incomplete/)
  assert.throws(() => crmConfigured({ ...ENV, CRM_EVENTS_URL: 'http://crm.example.com/mail-center/events/fit' }), /CRM events configuration incomplete/)
  assert.throws(() => crmConfigured({ ...ENV, CRM_EVENTS_URL: 'https://crm.example.com/other' }), /CRM events configuration incomplete/)
  assert.throws(() => crmConfigured({ ...ENV, CRM_EVENT_SECRET: 'short' }), /CRM events configuration incomplete/)
  assert.throws(() => crmConfigured({ ...ENV, CRM_MODE: 'prod' }), /CRM events configuration incomplete/)
  const secret = 'very-secret-value-'.repeat(3)
  try {
    crmConfigured({ CRM_EVENTS_URL: 'http://bad.test/x/mail-center/events/fit', CRM_EVENT_SECRET: secret, CRM_MODE: 'test' })
  } catch (err) {
    assert.equal(err.message, 'CRM events configuration incomplete')
    assert.ok(!err.message.includes(secret))
    assert.ok(!err.message.includes('http://bad.test'))
  }
})

test('crmEmit stores exact body shape, dedupes deterministic keys and rejects bad input', () => {
  const db = freshDb()
  const userId = 'user-1'
  const now = 1700000000000
  const key = 'signup'
  const expectedId = 'signup_' + createHash('sha256').update('signup/' + userId + '/' + key).digest('hex').slice(0, 40)
  const body = crmEmit(db, 'signup', userId, { key }, ENV, now)
  assert.deepEqual(Object.keys(body), ['id', 'type', 'customer', 'time', 'mode'])
  assert.deepEqual(body, { id: expectedId, type: 'signup', customer: crmCustomer(userId), time: now, mode: 'test' })
  assert.equal(crmCustomer(userId), createHash('sha256').update('okifit/' + userId).digest('hex').slice(0, 32))
  const rows = db.prepare('SELECT * FROM crm_outbox').all()
  assert.equal(rows.length, 1)
  assert.equal(rows[0].id, expectedId)
  assert.equal(rows[0].body, JSON.stringify(body))
  assert.equal(rows[0].created_at, now)
  assert.equal(rows[0].attempts, 0)
  assert.equal(rows[0].next_at, now)

  const again = crmEmit(db, 'signup', userId, { key }, ENV, now + 5)
  assert.deepEqual(again, { ...body, time: now + 5 })
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM crm_outbox').get().n, 1)

  const randomA = crmEmit(db, 'login', userId, {}, ENV, now)
  const randomB = crmEmit(db, 'login', userId, {}, ENV, now)
  assert.notEqual(randomA.id, randomB.id)
  assert.match(randomA.id, /^[a-zA-Z0-9_-]{1,100}$/)

  assert.equal(crmEmit(db, 'unknown', userId, {}, ENV, now), null)
  assert.equal(crmEmit(db, 'signup', '', {}, ENV, now), null)
  assert.equal(crmEmit(db, 'signup', 123, {}, ENV, now), null)
  assert.equal(crmEmit(db, 'signup', userId, {}, {}, now), null)
  assert.equal(crmEmit(db, 'signup', userId, {}, { CRM_EVENTS_URL: ENV.CRM_EVENTS_URL }, now), null)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM crm_outbox').get().n, 3)
})

test('crmEmit validates order and refund money fields', () => {
  const db = freshDb()
  const userId = 'user-2'
  const now = 1700000000000
  const order = crmEmit(db, 'order', userId, { key: 'inv/1', currency: 'usd', cents: 1299, payment: 'pi_1' }, ENV, now)
  assert.deepEqual(Object.keys(order), ['id', 'type', 'customer', 'time', 'mode', 'currency', 'cents', 'payment'])
  assert.equal(order.currency, 'USD')
  assert.equal(order.cents, 1299)
  assert.equal(order.payment, 'pi_1')

  const refund = crmEmit(db, 'refund', userId, { key: 'ref/1', currency: 'eur', cents: 500, payment: 'ch/1 bad!' }, ENV, now)
  assert.equal(refund.currency, 'EUR')
  assert.equal(refund.cents, 500)
  assert.equal(refund.payment, 'ch_1_bad_')

  const longPayment = 'p'.repeat(150)
  assert.equal(crmEmit(db, 'order', userId, { currency: 'USD', cents: 1, payment: longPayment }, ENV, now).payment.length, 100)

  const before = db.prepare('SELECT COUNT(*) AS n FROM crm_outbox').get().n
  assert.equal(crmEmit(db, 'order', userId, { currency: 'US', cents: 100, payment: 'p' }, ENV, now), null)
  assert.equal(crmEmit(db, 'order', userId, { currency: 'USD', cents: 0, payment: 'p' }, ENV, now), null)
  assert.equal(crmEmit(db, 'order', userId, { currency: 'USD', cents: -1, payment: 'p' }, ENV, now), null)
  assert.equal(crmEmit(db, 'order', userId, { currency: 'USD', cents: 1.5, payment: 'p' }, ENV, now), null)
  assert.equal(crmEmit(db, 'order', userId, { currency: 'USD', cents: 100 }, ENV, now), null)
  assert.equal(crmEmit(db, 'order', userId, { currency: 'USD', cents: 100, payment: '' }, ENV, now), null)
  assert.equal(crmEmit(db, 'order', userId, { currency: 'USD', cents: 100, payment: '!!!' }, ENV, now).payment, '___')
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM crm_outbox').get().n, before + 1)

  const login = crmEmit(db, 'login', userId, { key: 'k', currency: 'bad', cents: -1, payment: '???' }, ENV, now)
  assert.ok(login)
  assert.equal('currency' in login, false)
  assert.equal('cents' in login, false)
  assert.equal('payment' in login, false)
})

test('crmFlush sends signed body once and deletes on 2xx', async () => {
  const db = freshDb()
  const now = 5000000
  const emitted = crmEmit(db, 'signup', 'user-3', { key: 'k' }, ENV, now - 1000)
  const stored = db.prepare('SELECT body FROM crm_outbox').get().body
  assert.equal(stored, JSON.stringify(emitted))
  const calls = []
  const result = await crmFlush(db, {
    env: ENV,
    now: () => now,
    fetchImpl: async (url, options) => {
      calls.push({ url, options })
      return new Response('ok', { status: 200 })
    },
  })
  assert.deepEqual(result, { sent: 1, failed: 0, dropped: 0 })
  assert.equal(calls.length, 1)
  const { url, options } = calls[0]
  assert.equal(url, ENV.CRM_EVENTS_URL)
  assert.equal(options.method, 'POST')
  assert.equal(options.redirect, 'error')
  assert.equal(options.headers['Content-Type'], 'application/json')
  assert.equal(options.headers['X-Event-Time'], String(now))
  const expected = createHmac('sha256', ENV.CRM_EVENT_SECRET).update(String(now) + '.' + stored).digest('hex')
  assert.equal(options.headers['X-Event-Signature'], expected)
  assert.equal(options.body, stored)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM crm_outbox').get().n, 0)
})

test('crmFlush backs off on 429 and drops on 400', async () => {
  const db = freshDb()
  const now = 100000
  crmEmit(db, 'login', 'user-4', { key: 'a' }, ENV, now - 1000)
  let fetchCalls = 0
  const throttled = await crmFlush(db, {
    env: ENV,
    now: () => now,
    fetchImpl: async () => { fetchCalls++; return new Response('slow down', { status: 429 }) },
  })
  assert.deepEqual(throttled, { sent: 0, failed: 1, dropped: 0 })
  const row = db.prepare('SELECT attempts, next_at FROM crm_outbox').get()
  assert.equal(row.attempts, 1)
  assert.equal(row.next_at, now + 60000)

  const early = await crmFlush(db, {
    env: ENV,
    now: () => now,
    fetchImpl: async () => { fetchCalls++; return new Response('ok', { status: 200 }) },
  })
  assert.deepEqual(early, { sent: 0, failed: 0, dropped: 0 })
  assert.equal(fetchCalls, 1)

  crmEmit(db, 'signup', 'user-5', { key: 'b' }, ENV, now - 1000)
  const rejected = await crmFlush(db, {
    env: ENV,
    now: () => now + 60000,
    fetchImpl: async (url, options) => {
      const payload = JSON.parse(options.body)
      return new Response('bad', { status: payload.type === 'login' ? 400 : 200 })
    },
  })
  assert.deepEqual(rejected, { sent: 1, failed: 0, dropped: 1 })
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM crm_outbox').get().n, 0)
})

test('crmFlush drops rows older than 3 days and handles busy guard', async () => {
  const db = freshDb()
  const base = 10 * 86400000
  crmEmit(db, 'signup', 'old-user', { key: 'old' }, ENV, base - 3 * 86400000 - 1)
  let called = 0
  const expired = await crmFlush(db, {
    env: ENV,
    now: () => base,
    fetchImpl: async () => { called++; return new Response('ok', { status: 200 }) },
  })
  assert.deepEqual(expired, { sent: 0, failed: 0, dropped: 1 })
  assert.equal(called, 0)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM crm_outbox').get().n, 0)

  crmEmit(db, 'signup', 'busy-user', { key: 'busy' }, ENV, base - 1000)
  let release
  const gate = new Promise((resolve) => { release = resolve })
  let fetches = 0
  const first = crmFlush(db, {
    env: ENV,
    now: () => base,
    fetchImpl: async () => { fetches++; await gate; return new Response('ok', { status: 200 }) },
  })
  const second = await crmFlush(db, {
    env: ENV,
    now: () => base,
    fetchImpl: async () => { fetches++; return new Response('ok', { status: 200 }) },
  })
  assert.deepEqual(second, { sent: 0, failed: 0, dropped: 0, busy: true })
  release()
  assert.deepEqual(await first, { sent: 1, failed: 0, dropped: 0 })
  assert.equal(fetches, 1)
})

test('unconfigured CRM is inert', async () => {
  const db = freshDb()
  assert.equal(crmEmit(db, 'signup', 'u', {}, {}, 1000), null)
  assert.deepEqual(await crmFlush(db, { env: {} }), { sent: 0, failed: 0, dropped: 0 })
  assert.equal(startCrm(db, {}), undefined)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM crm_outbox').get().n, 0)
})
