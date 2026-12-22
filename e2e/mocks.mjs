// Local stand-ins for the three outside services, so the whole app can be tested end to end
// without real keys: an OpenAI-compatible AI, the Stripe API (+ hosted checkout and portal pages
// and signed webhooks) and an SMTP server. Control/inspection API on the same port as Stripe.
//
//   node e2e/mocks.mjs        AI :3399 · Stripe :3398 · SMTP :2525
import http from 'node:http'
import net from 'node:net'
import { createHmac } from 'node:crypto'

const APP = process.env.E2E_APP || 'http://127.0.0.1:3300'
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || 'whsec_e2e'
const body = (req) => new Promise((resolve) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => resolve(b)) })
const send = (res, status, data, type = 'application/json') => { res.writeHead(status, { 'Content-Type': type }); res.end(typeof data === 'string' ? data : JSON.stringify(data)) }

// ---------- AI ----------
const aiCalls = []
const ai = (content) => ({ choices: [{ message: { content } }], usage: { prompt_tokens: 900, completion_tokens: 250 } })
let aiFail = 0
http.createServer(async (req, res) => {
  const b = JSON.parse((await body(req)) || '{}')
  const sys = String(b.messages?.[0]?.content ?? '')
  const last = b.messages?.[b.messages.length - 1]?.content
  const hasImage = Array.isArray(last) && last.some((p) => p.type === 'image_url')
  aiCalls.push({ model: b.model, kind: sys.includes('nutrition analyst') ? (hasImage ? 'photo' : 'food') : sys.includes('AI coach') ? 'coach' : 'plan', auth: req.headers.authorization })
  if (aiFail > 0) { aiFail--; return send(res, 500, { error: { message: 'mock outage' } }) }
  if (sys.includes('nutrition analyst')) {
    return send(res, 200, ai(JSON.stringify({ items: [
      { name: hasImage ? 'Kung pao chicken' : 'Beef noodle soup', grams: 250, kcal: 480, protein: 32, carbs: 18, fat: 31, confidence: 'high', note: 'One serving' },
      { name: 'Steamed white rice', grams: 200, kcal: 260, protein: 5, carbs: 57, fat: 0.5, confidence: 'medium' },
      { name: 'Chili oil', grams: 15, kcal: 125, protein: 0, carbs: 0.5, fat: 14, confidence: 'low', note: 'Hard to see how much' },
    ] })))
  }
  if (sys.includes('AI coach')) return send(res, 200, ai('**Solid week.** You trained and logged food.\n\n- Keep protein up\n- Book your next session'))
  // plan builder: echo something the server can parse; fall back handled by the app if not
  return send(res, 200, ai(JSON.stringify({ summary: 'Two full-body days built around the basics.', workouts: [
    { day: 'Monday', title: 'Full Body A', kind: 'strength', duration: 40, description: 'Squat, push, pull.', exercises: [{ name: 'Goblet Squat', sets: 3, reps: '8–10', restSeconds: 75, category: 'Legs', weighted: true }, { name: 'Push-Up', sets: 3, reps: '8–10', restSeconds: 75, category: 'Chest', weighted: false }, { name: 'Dumbbell Row', sets: 3, reps: '8–10', restSeconds: 75, category: 'Back', weighted: true }, { name: 'Plank', sets: 3, reps: '8–10', restSeconds: 75, category: 'Core', weighted: false }] },
    { day: 'Thursday', title: 'Full Body B', kind: 'strength', duration: 40, description: 'Hinge, press, core.', exercises: [{ name: 'Romanian Deadlift', sets: 3, reps: '8–10', restSeconds: 75, category: 'Legs', weighted: true }, { name: 'Overhead Press', sets: 3, reps: '8–10', restSeconds: 75, category: 'Shoulders', weighted: true }, { name: 'Lat Pulldown', sets: 3, reps: '8–10', restSeconds: 75, category: 'Back', weighted: true }, { name: 'Dead Bug', sets: 3, reps: '8–10', restSeconds: 75, category: 'Core', weighted: false }] },
  ] })))
}).listen(3399)

// ---------- Stripe ----------
const PRICES = { price_m: { unit_amount: 999, interval: 'month' }, price_y: { unit_amount: 5999, interval: 'year' }, price_f: { unit_amount: 8999, interval: 'year' } }
const checkoutKeys = new Map()
const sessions = new Map() // cs id → { price, user, success, cancel, trial, customer }
const subs = new Map() // sub id → subscription object
const stripeCalls = []
let seq = 0
const parseForm = (s) => Object.fromEntries(new URLSearchParams(s))

async function webhook(type, object) {
  const payload = JSON.stringify({ id: `evt_${++seq}`, type, data: { object } })
  const t = Math.floor(Date.now() / 1000)
  const sig = createHmac('sha256', WEBHOOK_SECRET).update(`${t}.${payload}`).digest('hex')
  const r = await fetch(`${APP}/api/stripe/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': `t=${t},v1=${sig}` }, body: payload })
  return r.status
}
const subscription = (id, customer, price, user, { trial, status, cancelAtEnd } = {}) => {
  const p = PRICES[price]
  const end = Math.floor(Date.now() / 1000) + (trial ? 7 * 86400 : p.interval === 'year' ? 365 * 86400 : 30 * 86400)
  return { id, customer, status: status ?? (trial ? 'trialing' : 'active'), metadata: { user_id: user }, cancel_at_period_end: !!cancelAtEnd, trial_end: trial ? end : null, current_period_end: end,
    items: { data: [{ current_period_end: end, price: { id: price, recurring: { interval: p.interval } } }] } }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const raw = await body(req)
  const path = url.pathname
  // --- control API for tests ---
  if (path === '/_/mails') return send(res, 200, mails)
  if (path === '/_/ai') return send(res, 200, aiCalls)
  if (path === '/_/ai-fail') { aiFail = Number(url.searchParams.get('n') || 1); return send(res, 200, { ok: true }) }
  if (path === '/_/stripe') return send(res, 200, stripeCalls)
  if (path === '/_/reset') { mails.length = 0; aiCalls.length = 0; stripeCalls.length = 0; return send(res, 200, { ok: true }) }
  // --- hosted pages ---
  if (path.startsWith('/pay/')) {
    const s = sessions.get(path.slice(5))
    if (!s) return send(res, 404, 'unknown session', 'text/plain')
    if (url.searchParams.get('do') === 'cancel') { res.writeHead(302, { Location: s.cancel }); return res.end() }
    if (url.searchParams.get('do') === 'pay') {
      if (s.status !== 'open') return send(res,409,'checkout not open','text/plain')
      s.status='complete'
      const subId = `sub_${++seq}`
      const sub = subscription(subId, s.customer, s.price, s.user, { trial: s.trial })
      sub.metadata.checkout_attempt=s.attempt
      subs.set(subId, sub)
      await webhook('checkout.session.completed', { id: path.slice(5), mode: 'subscription', client_reference_id: s.user, customer: s.customer, subscription: subId, metadata: { user_id: s.user, checkout_attempt: s.attempt } })
      await webhook('customer.subscription.created', sub)
      res.writeHead(302, { Location: s.success }); return res.end()
    }
    return send(res, 200, `<!doctype html><title>Mock checkout</title><h1>Mock Stripe Checkout</h1><p id="plan">${s.price}${s.trial ? ' · 7-day trial' : ''}</p><a id="pay" href="?do=pay">Pay</a> <a id="cancel" href="?do=cancel">Back</a>`, 'text/html; charset=utf-8')
  }
  if (path.startsWith('/portal/')) {
    const customer = path.split('/')[2]
    const sub = [...subs.values()].find((x) => x.customer === customer && x.status !== 'canceled')
    const back = url.searchParams.get('return') || APP
    const act = url.searchParams.get('do')
    if (sub && act === 'cancel') { sub.cancel_at_period_end = true; await webhook('customer.subscription.updated', sub) }
    if (sub && act === 'end') { sub.status = 'canceled'; await webhook('customer.subscription.deleted', sub) }
    if (act) { res.writeHead(302, { Location: back }); return res.end() }
    const q = `return=${encodeURIComponent(back)}`
    return send(res, 200, `<!doctype html><title>Mock portal</title><h1>Mock billing portal</h1><a id="cancel" href="?do=cancel&${q}">Cancel at period end</a> <a id="end" href="?do=end&${q}">End now</a> <a id="back" href="${back}">Return</a>`, 'text/html; charset=utf-8')
  }
  // --- API ---
  if (!path.startsWith('/v1/')) return send(res, 404, { error: { message: 'not found' } })
  if (!/^Bearer sk_/.test(req.headers.authorization || '')) return send(res, 401, { error: { message: 'bad key' } })
  const form = parseForm(raw)
  stripeCalls.push({ method: req.method, path, form })
  let m
  if ((m = path.match(/^\/v1\/prices\/(\w+)$/)) && PRICES[m[1]]) return send(res, 200, { id: m[1], unit_amount: PRICES[m[1]].unit_amount, currency: 'usd' })
  if (path === '/v1/checkout/sessions' && req.method === 'POST') {
    const key=req.headers['idempotency-key']
    const known=checkoutKeys.get(key)
    if(known) return send(res,200,{id:known,status:sessions.get(known).status,url:`http://127.0.0.1:3398/pay/${known}`})
    const id = `cs_${++seq}`
    sessions.set(id, { price: form['line_items[0][price]'], user: form.client_reference_id, success: form.success_url, cancel: form.cancel_url, trial: !!form['subscription_data[trial_period_days]'], customer: form.customer || `cus_${seq}`, attempt: form['metadata[checkout_attempt]'], status:'open' })
    if(key)checkoutKeys.set(key,id)
    return send(res, 200, { id, status:'open', url: `http://127.0.0.1:3398/pay/${id}` })
  }
  if ((m=path.match(/^\/v1\/checkout\/sessions\/(\w+)(\/expire)?$/)) && sessions.has(m[1])) {
    const session=sessions.get(m[1])
    if(m[2] && req.method==='POST') { if(session.status!=='open')return send(res,409,{error:{message:'not open'}});session.status='expired' }
    return send(res,200,{id:m[1],status:session.status,url:session.status==='open'?`http://127.0.0.1:3398/pay/${m[1]}`:null})
  }
  if (path === '/v1/billing_portal/sessions' && req.method === 'POST') return send(res, 200, { url: `http://127.0.0.1:3398/portal/${form.customer}?return=${encodeURIComponent(form.return_url)}` })
  if ((m = path.match(/^\/v1\/subscriptions\/(\w+)$/)) && subs.has(m[1])) {
    const sub = subs.get(m[1])
    if (req.method === 'DELETE') sub.status = 'canceled'
    return send(res, 200, sub)
  }
  return send(res, 404, { error: { message: `mock: no such route ${req.method} ${path}` } })
}).listen(3398)

// ---------- SMTP sink ----------
const mails = []
net.createServer((sock) => {
  let data = false, buf = '', mail = { to: [] }
  const say = (l) => sock.write(`${l}\r\n`)
  say('220 mock ESMTP')
  sock.on('error', () => {})
  sock.on('data', (chunk) => {
    buf += chunk.toString('utf8')
    if (data) {
      const end = buf.indexOf('\r\n.\r\n')
      if (end === -1) return
      mail.raw = buf.slice(0, end)
      // quoted-printable → text, enough to pull links out
      const text = mail.raw.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
      mail.subject = /^Subject: (.*)$/m.exec(mail.raw)?.[1] ?? ''
      mail.links = [...new Set([...text.matchAll(/https?:\/\/[^\s"<>]+/g)].map((x) => x[0]))]
      mail.at = Date.now()
      mails.push(mail)
      buf = buf.slice(end + 5); data = false; mail = { to: [] }
      return say('250 queued')
    }
    let i
    while (!data && (i = buf.indexOf('\r\n')) !== -1) {
      const line = buf.slice(0, i); buf = buf.slice(i + 2)
      const cmd = line.slice(0, 4).toUpperCase()
      if (cmd === 'EHLO' || cmd === 'HELO') { sock.write('250-mock\r\n250 8BITMIME\r\n') }
      else if (cmd === 'MAIL') { mail.from = line; say('250 ok') }
      else if (cmd === 'RCPT') { mail.to.push(/<([^>]+)>/.exec(line)?.[1] ?? line); say('250 ok') }
      else if (cmd === 'DATA') { data = true; say('354 go') }
      else if (cmd === 'QUIT') { say('221 bye'); sock.end() }
      else say('250 ok')
    }
  })
}).listen(2525)

console.log('mocks up · AI :3399 · Stripe :3398 · SMTP :2525')
