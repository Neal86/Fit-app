import { Capacitor } from '@capacitor/core'
import NativePro from './NativePro'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Dumbbell, RefreshCw, ShieldCheck, Sparkles, Utensils, X } from 'lucide-react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { AuthForm } from '../components/AuthForm'
import { api, formatPrice } from '../lib/api'
import { PRO_FEATURES } from '../lib/pro'
import { track } from '../lib/telemetry'
import { HeroArt } from '../components/paywall/HeroArt'
import { PlanPicker, type PlanId } from '../components/paywall/PlanPicker'
import { ComparisonTable } from '../components/paywall/ComparisonTable'
import { TrustRow } from '../components/paywall/TrustRow'
import '../paywall-proof.css'
import '../components/paywall/paywall-r6.css'

type Billing = PlanId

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
  const familyAvailable = Boolean(billing?.family && familyPrice && familyPerPerson)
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

  if (isPro) {
    const p = account?.plan
    return (
      <section className="pro-page pp-paywall pp-owned">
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

  const ctaText = trial
    ? t('Start {n}-day free trial', { n: billing?.trialDays ?? 7 })
    : t('Subscribe for {price}', { price: planPrice })

  const cta = enabled && session ? (
    <button type="button" className="primary-button wide pro-cta pp-cta-button" disabled={busy} onClick={() => void checkout(plan)}>
      <span className="pp-cta-main">
        {busy ? <RefreshCw className="spin" size={18} aria-hidden="true" /> : <Sparkles size={18} aria-hidden="true" />}
        {ctaText}
      </span>
      {trial && !busy && <span className="pp-cta-sub">{t('then {price}/year', { price: planPrice })}</span>}
    </button>
  ) : !enabled ? (
    <button type="button" className="primary-button wide pro-cta pp-cta-button" disabled>
      <span className="pp-cta-main"><Sparkles size={18} aria-hidden="true" />{t('Coming soon')}</span>
    </button>
  ) : (
    <a className="primary-button wide pro-cta pp-cta-button" href="#pp-signup">
      <span className="pp-cta-main">{t('Create a free account')}</span>
    </a>
  )

  return (
    <section className="pro-page pp-paywall">
      {welcome && <button type="button" className="pro-skip pp-skip" onClick={() => navigate('/', { replace: true })}>{t('Maybe later')}<X size={16} aria-hidden="true" /></button>}

      <div className="pp-hero">
        <div className="pp-hero-copy">
          <span className="pro-badge pp-badge"><Sparkles size={14} aria-hidden="true" />PRO</span>
          <h1>{t('Reach your goal faster with Pro')}</h1>
          <p>{t('Personalized workouts, calorie targets and AI coaching in one app.')}</p>
        </div>
        <div className="pp-hero-visual">
          <HeroArt label={t('Illustration of the AI coach next to your progress chart')} />
        </div>
      </div>

      {waiting && <p className="form-note ok"><RefreshCw className="spin" size={14} aria-hidden="true" /> {t('Payment received. Activating Pro…')}</p>}
      {params.get('checkout') === 'cancel' && <p className="form-note">{t('Checkout canceled. You have not been charged.')}</p>}

      <section className="pp-section pp-plans-section" aria-labelledby="pp-plans-title">
        <div className="pp-section-head">
          <h2 id="pp-plans-title">{t('Choose your plan')}</h2>
          <p>{t('Cancel anytime. Prices in USD.')}</p>
        </div>
        <PlanPicker
          value={plan}
          onChange={setPlan}
          yearly={yearly}
          yearlyPerMonth={yearlyPerMonth}
          monthly={monthly}
          saving={saving}
          familyPrice={familyPrice}
          familyPerPerson={familyPerPerson}
          familySize={familySize}
          familyAvailable={familyAvailable}
        />
      </section>

      <div className="pp-cta-bar">
        {cta}
        {error && <p className="form-note warn pp-error" role="alert">{error}</p>}
      </div>

      <div className="pp-trust-strip">
        <TrustRow />
      </div>

      {enabled && !session && (
        <>
          <p className="muted center pp-auth-intro">{t('Create a free account first — it also backs up your data.')}</p>
          <div className="panel pro-auth pp-auth" id="pp-signup">
            <AuthForm initialMode="register" />
          </div>
        </>
      )}

      <p className="billing-terms pp-terms">
        <ShieldCheck size={14} aria-hidden="true" />
        {trial
          ? t('Free for {n} days, then {price} per year. Cancel any time before the trial ends and you will not be charged.', { n: billing?.trialDays ?? 7, price: planPrice })
          : t('{price} per {period}, renews automatically. Cancel any time in Manage subscription.', { price: planPrice, period: t(plan === 'monthly' ? 'month' : 'year') })}
        {plan === 'family' && <> {t('Add up to {n} people by email from your profile after you subscribe.', { n: familySize - 1 })}</>}
        {' '}<a href="/terms.html" target="_blank" rel="noreferrer">{t('Terms')}</a> · <a href="/privacypolicy.html" target="_blank" rel="noreferrer">{t('Privacy')}</a>
      </p>

      <section className="pp-section pp-benefits" aria-labelledby="pp-benefits-title">
        <div className="pp-section-head">
          <h2 id="pp-benefits-title">{t('Everything Pro adds')}</h2>
        </div>
        <ul className="pro-list pp-benefit-list">
          {PRO_FEATURES.map((f) => (
            <li key={f.key}>
              <span className="pp-benefit-icon" aria-hidden="true"><Sparkles size={17} /></span>
              <span><strong>{t(f.title)}</strong><small>{t(f.text)}</small></span>
            </li>
          ))}
        </ul>
      </section>

      <div className="two-in-one pp-two-in-one">
        <span><Dumbbell size={18} aria-hidden="true" />{t('Workout app')}</span><b aria-hidden="true">+</b><span><Utensils size={18} aria-hidden="true" />{t('Nutrition app')}</span><b aria-hidden="true">+</b><span><Sparkles size={18} aria-hidden="true" />{t('AI coach')}</span>
        <small>{t('One subscription instead of two or three, and they finally talk to each other: your food follows your training, and your training follows your recovery.')}</small>
      </div>

      <section className="pp-section pp-compare-section" aria-labelledby="pp-compare-title">
        <div className="pp-section-head">
          <h2 id="pp-compare-title">{t('Free vs Pro')}</h2>
        </div>
        <ComparisonTable freeN={freeN} familySize={familySize} />
      </section>

      <div className="faq pp-faq">
        <details><summary>{t('What happens to my data if I cancel?')}</summary><p>{t('Nothing is deleted. You keep every log and your plan, and go back to the free plan with {n} AI uses a week.', { n: freeN })}</p></details>
        <details><summary>{t('Is the free plan really free?')}</summary><p>{t('Yes. Logging, plans, barcode scanning, sync and progress tracking are free forever, with no ads.')}</p></details>
        {billing?.family && <details><summary>{t('How does the family plan work?')}</summary><p>{t('One payment covers you and up to {n} other people. Add their email in your profile; they get Pro as soon as they sign in with it, and each person keeps their own private data.', { n: familySize - 1 })}</p></details>}
        <details><summary>{t('What does "unlimited" mean?')}</summary><p>{t('Use the AI as much as you like for your own logging and coaching. To keep it fast for everyone, there is a fair-use ceiling of {n} AI requests in 24 hours, far above normal use.', { n: account?.plan?.aiDailyLimit ?? 50 })}</p></details>
        <details><summary>{t('How does the trial work?')}</summary><p>{t('The yearly plan includes a {n}-day free trial for new subscribers. You are only charged if you keep Pro after the trial, and you can cancel from your profile at any time.', { n: billing?.trialDays ?? 7 })}</p></details>
      </div>
    </section>
  )
}
