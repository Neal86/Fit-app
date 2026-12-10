import { Capacitor } from '@capacitor/core'
import NativePro from './NativePro'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, CheckCircle2, Dumbbell, Minus, RefreshCw, ShieldCheck, Sparkles, Users, Utensils, X } from 'lucide-react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { AuthForm } from '../components/AuthForm'
import { api, formatPrice } from '../lib/api'
import { COMPARE_ROWS, PRO_FEATURES } from '../lib/pro'
import { track } from '../lib/telemetry'

type Billing = 'monthly' | 'yearly' | 'family'

export default function Pro() {
  return Capacitor.isNativePlatform() ? <NativePro /> : <WebPro />
}

function WebPro() {
  const { session, account, isPro, billing, refreshAccount, notify, update, state } = useStore()
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [plan, setPlan] = useState<Billing>('yearly')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [waiting, setWaiting] = useState(params.get('checkout') === 'success')
  const welcome = params.get('welcome') === '1'

  useEffect(() => { track('paywall_view') }, [])
  useEffect(() => { if (welcome && !state.preferences.proOfferSeen) update((s) => ({ ...s, preferences: { ...s.preferences, proOfferSeen: true } })) }, [welcome, state.preferences.proOfferSeen, update])

  // After Stripe redirects back, wait for the webhook to activate Pro.
  useEffect(() => {
    if (!waiting) return
    if (isPro) { setWaiting(false); notify(t('Welcome to Pro!')); setParams({}, { replace: true }); return }
    let n = 0
    const timer = window.setInterval(() => { n++; void refreshAccount(); if (n > 20) { window.clearInterval(timer); setWaiting(false) } }, 1500)
    return () => window.clearInterval(timer)
  }, [waiting, isPro, refreshAccount, notify, t, setParams])

  const prices = billing?.prices ?? { monthly: { amount: 999, currency: 'usd' }, yearly: { amount: 5999, currency: 'usd' } }
  const monthly = formatPrice(prices.monthly, locale)
  const yearly = formatPrice(prices.yearly, locale)
  const yearlyPerMonth = formatPrice(prices.yearly, locale, 12)
  const saving = Math.round((1 - prices.yearly.amount / (prices.monthly.amount * 12)) * 100)
  const familyPrice = prices.family ? formatPrice(prices.family, locale) : undefined
  const familySize = billing?.familySize ?? 4
  const familyPerPerson = prices.family ? formatPrice({ ...prices.family, amount: prices.family.amount / familySize }, locale, 12) : undefined
  const freeN = billing?.freeAiWeekly ?? 5
  const trial = plan !== 'monthly' && (account?.plan?.trialAvailable ?? true) && (billing?.trialDays ?? 0) > 0
  const planPrice = plan === 'yearly' ? yearly : plan === 'family' ? familyPrice ?? yearly : monthly
  const enabled = !!billing?.enabled

  const checkout = async (which: Billing) => {
    if (!session) return
    setBusy(true); setError('')
    try { window.location.href = (await api.checkout(session.token, which)).url }
    catch (err) { setError(t((err as Error).message)); setBusy(false) }
  }

  const manage = async () => {
    if (!session) return
    setBusy(true)
    try { window.location.href = (await api.portal(session.token)).url } catch (err) { notify(t((err as Error).message)); setBusy(false) }
  }

  const cell = (v: string | boolean) => (v === true ? <Check className="yes" size={18} /> : v === false ? <Minus className="no" size={18} /> : <span>{t(v, { n: freeN })}</span>)

  if (isPro) {
    const p = account?.plan
    return (
      <section className="pro-page">
        <div className="pro-hero owned">
          <span className="pro-badge"><Sparkles size={14} />PRO</span>
          <h1>{t("You're on okifit Pro")}</h1>
          <p>{p?.status === 'family' ? t('Shared with you by {email} on a family plan.', { email: p.familyOwner ?? '' }) : p?.status === 'comp' ? t('Complimentary access.') : p?.status === 'trialing' && p.cancelAtPeriodEnd ? t('Trial ends on {date}. You will not be charged.', { date: new Date(p.renews ?? 0).toLocaleDateString(locale, { dateStyle: 'medium' }) }) : p?.status === 'trialing' ? t('Free trial — first charge on {date}.', { date: new Date(p.renews ?? 0).toLocaleDateString(locale, { dateStyle: 'medium' }) })
            : p?.cancelAtPeriodEnd ? t('Ends on {date}. You can resume any time before then.', { date: new Date(p.renews ?? 0).toLocaleDateString(locale, { dateStyle: 'medium' }) })
              : t('Renews on {date}.', { date: new Date(p?.renews ?? 0).toLocaleDateString(locale, { dateStyle: 'medium' }) })}</p>
          <div className="hero-actions">
            <Link className="primary-button" to="/">{t('Back to today')}</Link>
            {p?.status === 'native' && <a className="secondary-button" href={p.store === 'play_store' ? 'https://play.google.com/store/account/subscriptions' : 'https://apps.apple.com/account/subscriptions'}>{t('Manage subscription')}</a>}
            {p?.canManage && <button className="secondary-button" disabled={busy} onClick={() => void manage()}>{t('Manage subscription')}</button>}
          </div>
        </div>
        <ul className="pro-list">{PRO_FEATURES.map((f) => <li key={f.key}><CheckCircle2 size={18} /><span><strong>{t(f.title)}</strong><small>{t(f.text)}</small></span></li>)}</ul>
      </section>
    )
  }

  return (
    <section className="pro-page">
      {welcome && <button className="pro-skip" onClick={() => navigate('/', { replace: true })}>{t('Maybe later')}<X size={16} /></button>}
      <div className="pro-hero">
        <span className="pro-badge"><Sparkles size={14} />PRO</span>
        <h1>{t('Reach your goal faster with an AI coach in your pocket')}</h1>
        <p>{t('Training, nutrition and coaching in one app — for less than most apps charge for one of them.')}</p>
      </div>

      {waiting && <p className="form-note ok"><RefreshCw className="spin" size={14} /> {t('Payment received. Activating Pro…')}</p>}
      {params.get('checkout') === 'cancel' && <p className="form-note">{t('Checkout canceled. You have not been charged.')}</p>}

      <ul className="pro-list">{PRO_FEATURES.map((f) => <li key={f.key}><Sparkles size={18} /><span><strong>{t(f.title)}</strong><small>{t(f.text)}</small></span></li>)}</ul>

      <div className="two-in-one">
        <span><Dumbbell size={18} />{t('Workout app')}</span><b>+</b><span><Utensils size={18} />{t('Nutrition app')}</span><b>+</b><span><Sparkles size={18} />{t('AI coach')}</span>
        <small>{t('One subscription instead of two or three, and they finally talk to each other: your food follows your training, and your training follows your recovery.')}</small>
      </div>

      <div className="plan-picker" role="radiogroup" aria-label={t('Billing period')}>
        <button role="radio" aria-checked={plan === 'yearly'} className={`plan-option${plan === 'yearly' ? ' active' : ''}`} onClick={() => setPlan('yearly')}>
          {saving > 0 && <em className="plan-tag">{t('Save {n}%', { n: saving })}</em>}
          <strong>{t('Yearly')}</strong>
          <span className="plan-price">{yearlyPerMonth}<small>{t('/month')}</small></span>
          <small>{t('{price} billed yearly', { price: yearly })}</small>
        </button>
        <button role="radio" aria-checked={plan === 'monthly'} className={`plan-option${plan === 'monthly' ? ' active' : ''}`} onClick={() => setPlan('monthly')}>
          <strong>{t('Monthly')}</strong>
          <span className="plan-price">{monthly}<small>{t('/month')}</small></span>
          <small>{t('Billed monthly')}</small>
        </button>
        {billing?.family && familyPrice && (
          <button role="radio" aria-checked={plan === 'family'} className={`plan-option family${plan === 'family' ? ' active' : ''}`} onClick={() => setPlan('family')}>
            <em className="plan-tag">{t('Up to {n} people', { n: familySize })}</em>
            <strong><Users size={15} /> {t('Family')}</strong>
            <span className="plan-price">{familyPerPerson}<small>{t('/person/month')}</small></span>
            <small>{t('{price} billed yearly', { price: familyPrice })}</small>
          </button>
        )}
      </div>

      {!enabled && <button className="primary-button wide pro-cta" disabled><Sparkles size={18} />{t('Coming soon')}</button>}
      {enabled && !session && <>
        <p className="muted center">{t('Create a free account first — it also backs up your data.')}</p>
        <div className="panel pro-auth"><AuthForm initialMode="register" /></div>
      </>}
      {enabled && session && <>
        <button className="primary-button wide pro-cta" disabled={busy} onClick={() => void checkout(plan)}>
          {busy ? <RefreshCw className="spin" size={18} /> : <Sparkles size={18} />}
          {trial ? t('Start {n}-day free trial', { n: billing?.trialDays ?? 7 }) : t('Subscribe for {price}', { price: planPrice })}
        </button>
        {error && <p className="form-note warn" role="alert">{error}</p>}
      </>}
      <p className="billing-terms">
        <ShieldCheck size={14} />
        {trial
          ? t('Free for {n} days, then {price} per year. Cancel any time before the trial ends and you will not be charged.', { n: billing?.trialDays ?? 7, price: planPrice })
          : t('{price} per {period}, renews automatically. Cancel any time in Manage subscription.', { price: planPrice, period: t(plan === 'monthly' ? 'month' : 'year') })}
        {plan === 'family' && <> {t('Add up to {n} people by email from your profile after you subscribe.', { n: familySize - 1 })}</>}
        {' '}<a href="/terms.html" target="_blank" rel="noreferrer">{t('Terms')}</a> · <a href="/privacypolicy.html" target="_blank" rel="noreferrer">{t('Privacy')}</a>
      </p>

      <div className="panel compare">
        <div className="compare-row head"><span /><span>{t('Free')}</span><span className="pro-col">Pro</span></div>
        {COMPARE_ROWS.map((r) => <div className="compare-row" key={r.label}><span>{t(r.label)}</span>{cell(r.free)}<span className="pro-col">{cell(r.pro)}</span></div>)}
      </div>

      <div className="faq">
        <details><summary>{t('What happens to my data if I cancel?')}</summary><p>{t('Nothing is deleted. You keep every log and your plan, and go back to the free plan with {n} AI uses a week.', { n: freeN })}</p></details>
        <details><summary>{t('Is the free plan really free?')}</summary><p>{t('Yes. Logging, plans, barcode scanning, sync and progress tracking are free forever, with no ads.')}</p></details>
        {billing?.family && <details><summary>{t('How does the family plan work?')}</summary><p>{t('One payment covers you and up to {n} other people. Add their email in your profile; they get Pro as soon as they sign in with it, and each person keeps their own private data.', { n: familySize - 1 })}</p></details>}
        <details><summary>{t('What does "unlimited" mean?')}</summary><p>{t('Use the AI as much as you like for your own logging and coaching. To keep it fast for everyone, there is a fair-use ceiling of {n} AI requests in 24 hours, far above normal use.', { n: account?.plan?.aiDailyLimit ?? 50 })}</p></details>
        <details><summary>{t('How does the trial work?')}</summary><p>{t('The yearly plan includes a {n}-day free trial for new subscribers. You are only charged if you keep Pro after the trial, and you can cancel from your profile at any time.', { n: billing?.trialDays ?? 7 })}</p></details>
      </div>
    </section>
  )
}
