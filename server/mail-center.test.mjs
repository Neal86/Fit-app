import test from 'node:test'
import assert from 'node:assert/strict'
import { sendMail } from './mail.mjs'
import { randomUUID } from 'node:crypto'

test('Listmonk adapter requires TLS, stable deduplication and queue acknowledgement', async (t) => {
  const keys = []
  process.env.MAIL_CENTER_TOKEN = randomUUID()
  process.env.MAIL_CENTER_URL = 'http://invalid.test/mail-center/v1'
  const send = () => sendMail('reset', 'qa@example.test', 'https://okifit.okimonkey.com/reset-password?token=fixture')
  await assert.rejects(send(), /incomplete/)
  process.env.MAIL_CENTER_URL = 'https://mail.test/mail-center/v1'
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, process.env.MAIL_CENTER_URL)
    assert.equal(options.redirect, 'error')
    const { app, template, key } = JSON.parse(options.body)
    assert.equal(app, 'fit')
    assert.equal(template, 'reset')
    keys.push(key)
    return Response.json({ id: key, state: keys.length > 2 ? 'failed' : 'pending' })
  })
  await send()
  await send()
  assert.equal(keys[0], keys[1])
  await assert.rejects(send(), /rejected/)
})
