import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sandboxOrigin, assertTestKey, prepareStripeSandbox, isSandboxEventAllowed } from './stripe-sandbox.mjs'

const fixture = () => {
  const dir = mkdtempSync(join(tmpdir(), 'okifit-stripe-'))
  const env = { FIT_STRIPE_SANDBOX: '1', APP_URL: 'https://okifit-stage.okimonkey.com',
    DATA_DIR: dir, STRIPE_SECRET_KEY: 'sk_test_mock', STRIPE_PRICE_MONTHLY: 'price_month',
    STRIPE_PRICE_YEARLY: 'price_year', STRIPE_PRICE_FAMILY: 'price_family',
    STRIPE_WEBHOOK_SECRET: 'whsec_mock', STRIPE_PORTAL_CONFIGURATION: 'bpc_mock' }
  return { dir, env, cleanup: () => rmSync(dir, { recursive: true, force: true }) }
}
test('sandbox origin rejects production, ambiguous hosts, path and query', () => {
  assert.equal(sandboxOrigin('https://okifit-qa.okimonkey.com/'), 'https://okifit-qa.okimonkey.com')
  for (const url of ['https://okifit.okimonkey.com','https://oakifit.oakimonkey.com','http://okifit-stage.okimonkey.com','https://okifit-stage.okimonkey.com.evil.test','https://okifit-stage.okimonkey.com/test','https://okifit-stage.okimonkey.com/?prod=1']) assert.throws(() => sandboxOrigin(url))
})
test('test key validation fails closed without printing keys', () => {
  assert.doesNotThrow(() => assertTestKey('rk_test_mock'))
  for (const key of ['', 'bad', 'sk_live_fixture', 'rk_live_fixture']) assert.throws(() => assertTestKey(key), /test secret/)
})
test('new empty staging volume accepts restart but blocks opening in production or a different staging origin', () => {
  const {dir,env,cleanup} = fixture()
  try {
    prepareStripeSandbox(env, dir)
    assert.ok(existsSync(join(dir, '.okifit-stripe-sandbox')))
    writeFileSync(join(dir,'fitflow.db'),'fake')
    prepareStripeSandbox(env, dir)
    assert.throws(() => prepareStripeSandbox({}, dir), /outside sandbox mode/)
    assert.throws(() => prepareStripeSandbox({...env,APP_URL:'https://okifit-qa.okimonkey.com'},dir), /marker/)
  } finally {cleanup()}
})
test('existing production-like data cannot be adopted by staging', () => {
  const {dir,env,cleanup} = fixture()
  try {
    writeFileSync(join(dir,'fitflow.db'),'existing')
    assert.throws(() => prepareStripeSandbox(env,dir), /nonempty/)
    assert.ok(!existsSync(join(dir,'.okifit-stripe-sandbox')))
  } finally {cleanup()}
})
test('missing or unsafe sandbox config rejects before creating a marker', () => {
  const {dir,env,cleanup} = fixture()
  try {
    for (const patch of [{ FIT_STRIPE_SANDBOX:'yes' }, {STRIPE_SECRET_KEY:'sk_live_fixture'}, {STRIPE_API_BASE:'http://localhost'}, {STRIPE_PRICE_FAMILY:'price_month'}, {STRIPE_WEBHOOK_SECRET:''}, {STRIPE_PORTAL_CONFIGURATION:''}, {DATA_DIR:''}, {SMTP_URL:'smtps://example.test'}, {AI_API_KEY:'fixture'}, {PRO_EMAILS:'qa@example.test'}, {CRM_EVENTS_URL:'https://example.invalid/mail-center/events/fit'}, {CRM_EVENT_SECRET:'fixture'}, {CRM_MODE:'live'}]) {
      assert.throws(() => prepareStripeSandbox({...env,...patch},dir))
      assert.ok(!existsSync(join(dir,'.okifit-stripe-sandbox')))
    }
  } finally {cleanup()}
})
test('sandbox accepts strictly test-mode webhook events only; production remains unchanged', () => {
  const env = {FIT_STRIPE_SANDBOX:'1'}
  assert.equal(isSandboxEventAllowed({livemode:false},env),true)
  for (const item of [{livemode:true},{livemode:'false'},{}]) assert.equal(isSandboxEventAllowed(item,env),false)
  assert.equal(isSandboxEventAllowed({livemode:true},{}),true)
})

import { createHmac } from 'node:crypto'
import { verifyWebhook } from './billing.mjs'
test('real signature verifier rejects signed live/missing-mode events in sandbox', () => {
  const original = process.env.FIT_STRIPE_SANDBOX
  const now = Date.now(), t = Math.floor(now / 1000), secret = 'whsec_fixture'
  const verify = (event) => {
    const raw = JSON.stringify(event)
    const sig = createHmac('sha256', secret).update(t + '.' + raw).digest('hex')
    return verifyWebhook(raw, 't=' + t + ',v1=' + sig, secret, now)
  }
  try {
    process.env.FIT_STRIPE_SANDBOX = '1'
    assert.equal(verify({livemode:false,id:'evt_test_fixture'}).livemode,false)
    assert.throws(() => verify({livemode:true}), /Sandbox rejects/)
    assert.throws(() => verify({}), /Sandbox rejects/)
    delete process.env.FIT_STRIPE_SANDBOX
    assert.equal(verify({livemode:true}).livemode,true)
  } finally {
    if (original === undefined) delete process.env.FIT_STRIPE_SANDBOX
    else process.env.FIT_STRIPE_SANDBOX = original
  }
})
