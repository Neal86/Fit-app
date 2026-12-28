import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowRight, Bot, Check, ChevronDown, Dumbbell, Languages, ScanBarcode, TrendingUp } from 'lucide-react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { Modal } from '../components/ui'
import { AuthForm } from '../components/AuthForm'
import { DemoChat } from '../components/landing/DemoChat'
import { TrendCard } from '../components/landing/TrendCard'
import { AdaptArt, GoalArt, PlanArt } from '../components/landing/Illustrations'
import { CoachStepIcon, GoalStepIcon, PlanStepIcon } from '../components/landing/StepIcons'
import { OneAppCompare } from '../components/landing/OneAppCompare'
import { useInView } from '../components/landing/useInView'
import { TrustRow } from '../components/paywall/TrustRow'
import '../landing.css'
import '../components/landing/landing-r6.css'

const STEPS = [
  {
    art: GoalArt,
    icon: GoalStepIcon,
    title: 'Pick your goal',
    text: 'Tell us where you want to be, how often you can train and what equipment you have — gym, dumbbells or bodyweight.',
  },
  {
    art: PlanArt,
    icon: PlanStepIcon,
    title: 'Get a plan in 60 seconds',
    text: 'Receive a weekly training plan, daily calorie and macro targets, and meal ideas built around your goal.',
  },
  {
    art: AdaptArt,
    icon: CoachStepIcon,
    title: 'Chat with your coach and track progress',
    text: 'Log sets, meals or a photo, ask your coach what to change next, and watch your progress charts update.',
  },
]

const FEATURES = [
  {
    icon: Dumbbell,
    title: 'Smart workouts with set logging',
    text: 'Follow your plan set by set, see what you lifted last time, and let the plan progress with you.',
  },
  {
    icon: ScanBarcode,
    title: 'Food logging by search, photo or barcode',
    text: 'Find a food, snap a meal or scan a package — calories and macros are ready in seconds.',
  },
  {
    icon: Bot,
    title: 'AI coach that knows your plan',
    text: 'Ask what to eat, swap an exercise or shorten a workout. Answers use your plan and logs, not generic tips.',
  },
  {
    icon: TrendingUp,
    title: 'Progress charts that show what changed',
    text: 'Weight, strength and nutrition trends in one view, with a weekly review of what to adjust next.',
  },
]

const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: '$0',
    period: 'forever',
    cta: 'Start free',
    tagline: 'Everything you need to build the habit',
    features: [
      'Personalized weekly training plan',
      'Set-by-set logging and overload tips',
      'Food search, barcode and manual logging',
      'Calorie and macro targets, weight trend',
      'Weekly review and a few AI uses each week',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '$9.99',
    period: '/month',
    cta: 'Choose Pro',
    tagline: 'Unlimited AI coaching for training and food',
    features: [
      'Everything in Free',
      'AI photo and text meal logging',
      'AI coach that knows your plan and progress',
      'AI-built plans and smart calorie adjustments',
      'Written weekly review and coach alerts',
    ],
  },
  {
    id: 'family',
    name: 'Family',
    price: '$89.99',
    period: '/year',
    cta: 'Choose Family',
    tagline: 'Everything in Pro for your household',
    features: [
      'Everything in Pro',
      'Up to 4 people on one yearly plan',
      'Each person keeps their own private data',
      'Invite family members by email',
    ],
  },
]

const FAQS = [
  {
    q: 'Is it free?',
    a: 'Yes. You can build a plan, log workouts and food, and track progress for free, with no ads. Pro adds unlimited fair-use AI coaching and photo meal logging.',
  },
  {
    q: 'How much does Pro cost?',
    a: 'Pro is $9.99 per month or $59.99 per year (about $5.00 per month — save 50%). The Family plan is $89.99 per year for up to 4 people. Prices are in USD and you can cancel anytime.',
  },
  {
    q: 'Can I cancel anytime?',
    a: 'Yes. Subscriptions renew automatically until canceled. Cancel anytime from Manage subscription after subscribing, and you keep Pro until the period ends.',
  },
  {
    q: 'Is my data private?',
    a: 'Your logs stay on your device unless you sign in to sync. We do not sell your data or show ads, and you can export or delete it anytime.',
  },
  {
    q: 'Which devices can I use?',
    a: 'Use OkiFit in any modern web browser and install it to your phone or computer home screen as an app. Native iOS and Android apps are available from their app stores.',
  },
  {
    q: 'Do I need equipment?',
    a: 'No. Choose full gym, dumbbells at home or bodyweight only during setup, and your plan uses what you have.',
  },
  {
    q: 'Is this medical advice?',
    a: 'No. OkiFit is a general fitness and nutrition tool for people aged 13 and over. Calorie estimates and coaching are informational only — talk to a doctor before starting if you have a health condition, are pregnant, or have an injury.',
  },
]

export default function Landing() {
  const { update } = useStore()
  const { t, lang } = useI18n()
  const [showAuth, setShowAuth] = useState(false)
  const [openFaq, setOpenFaq] = useState<string | null>(null)
  const howReveal = useInView<HTMLElement>()
  const featuresReveal = useInView<HTMLElement>()
  const pricingReveal = useInView<HTMLElement>()
  const faqReveal = useInView<HTMLElement>()
  const setLanguage = (language: 'en' | 'zh' | 'es') => update((s) => ({ ...s, preferences: { ...s.preferences, language } }))
  const nextLang = lang === 'en' ? 'es' : lang === 'es' ? 'zh' : 'en'
  const langText = nextLang === 'zh' ? '中文' : nextLang === 'es' ? 'ES' : 'EN'
  const langLabel = nextLang === 'zh' ? t('Switch to Chinese') : nextLang === 'es' ? t('Switch to Spanish') : t('Switch to English')

  return (
    <div className="landing">
      <a className="lp-skip" href="#lp-main">{t('Skip to content')}</a>

      <header className="lp-header">
        <div className="lp-header-inner">
          <Link to="/" className="lp-brand" aria-label={t('OkiFit home')}>
            <span className="lp-brand-mark" aria-hidden="true"><Activity size={20} strokeWidth={2.4} /></span>
            <span className="lp-brand-name">okifit</span>
          </Link>
          <nav className="lp-nav" aria-label={t('Primary')}>
            <a href="#how-it-works">{t('How it works')}</a>
            <a href="#pricing">{t('Pricing')}</a>
            <a href="#faq">{t('FAQ')}</a>
          </nav>
          <div className="lp-header-actions">
            <button
              type="button"
              className="lp-lang-toggle"
              aria-label={`${langText} — ${langLabel}`}
              onClick={() => setLanguage(nextLang)}
            >
              <Languages size={15} aria-hidden="true" />
              <span lang={nextLang === 'zh' ? 'zh-CN' : nextLang}>{langText}</span>
            </button>
            <button type="button" className="lp-header-signin" onClick={() => setShowAuth(true)}>{t('Sign in')}</button>
            <Link to="/start" className="lp-btn lp-btn-primary lp-btn-sm">{t('Start free')}</Link>
          </div>
        </div>
      </header>

      <main id="lp-main" tabIndex={-1}>
        <section className="lp-hero" aria-labelledby="lp-hero-title">
          <div className="lp-hero-copy">
            <h1 id="lp-hero-title">{t('Your AI coach for training and food, in one plan.')}</h1>
            <p className="lp-hero-sub">{t('Tell OkiFit your goal, schedule and equipment. Get a weekly training plan, daily calorie targets and a coach that adapts as you log.')}</p>
            <div className="lp-hero-cta">
              <Link to="/start" className="lp-btn lp-btn-primary lp-btn-lg">{t('Build my free plan')}<ArrowRight size={18} aria-hidden="true" /></Link>
              <button type="button" className="lp-btn lp-btn-secondary lp-btn-lg" onClick={() => setShowAuth(true)}>{t('Sign in')}</button>
            </div>
            <TrustRow className="lp-hero-trust" />
          </div>
          <div className="lp-hero-demos">
            <DemoChat />
            <TrendCard />
          </div>
        </section>

        <section ref={howReveal.ref} className={`lp-section lp-how${howReveal.inView ? ' is-visible' : ''}`} id="how-it-works" aria-labelledby="lp-how-title">
          <div className="lp-section-head">
            <h2 id="lp-how-title">{t('How it works')}</h2>
            <p>{t('Three steps from goal to a plan that keeps up with you.')}</p>
          </div>
          <ol className="lp-steps">
            {STEPS.map((step, index) => {
              const Art = step.art
              const Icon = step.icon
              return (
                <li className="lp-step" key={step.title}>
                  <div className="lp-step-art"><Art /></div>
                  <div className="lp-step-head">
                    <span className="lp-step-icon" aria-hidden="true"><Icon /></span>
                    <span className="lp-step-num">{t('Step {n}', { n: index + 1 })}</span>
                  </div>
                  <h3>{t(step.title)}</h3>
                  <p>{t(step.text)}</p>
                </li>
              )
            })}
          </ol>
        </section>

        <section ref={featuresReveal.ref} className={`lp-section lp-features${featuresReveal.inView ? ' is-visible' : ''}`} id="features" aria-labelledby="lp-features-title">
          <div className="lp-section-head">
            <h2 id="lp-features-title">{t('Everything you need in one app')}</h2>
            <p>{t('Training, food and coaching share the same data — so advice actually fits your day.')}</p>
          </div>
          <ul className="lp-feature-grid">
            {FEATURES.map((feature) => {
              const Icon = feature.icon
              return (
                <li className="lp-feature" key={feature.title}>
                  <span className="lp-feature-icon" aria-hidden="true"><Icon size={20} /></span>
                  <h3>{t(feature.title)}</h3>
                  <p>{t(feature.text)}</p>
                </li>
              )
            })}
          </ul>
          <OneAppCompare />
        </section>

        <section ref={pricingReveal.ref} className={`lp-section lp-pricing${pricingReveal.inView ? ' is-visible' : ''}`} id="pricing" aria-labelledby="lp-pricing-title">
          <div className="lp-section-head">
            <h2 id="lp-pricing-title">{t('Simple pricing')}</h2>
            <p>{t('Start free. Upgrade for unlimited AI coaching whenever you want more.')}</p>
          </div>
          <ul className="lp-plans">
            {PLANS.map((plan) => (
              <li className={`lp-plan${plan.id === 'pro' ? ' featured' : ''}`} key={plan.id}>
                {plan.id === 'pro' && <span className="lp-plan-badge">{t('Most popular')}</span>}
                <div>
                  <h3>{t(plan.name)}</h3>
                  <p className="lp-plan-tagline">{t(plan.tagline)}</p>
                </div>
                <div>
                  <p className="lp-price"><strong>{plan.price}</strong><span>{t(plan.period)}</span></p>
                  {plan.id === 'free' && <p className="lp-price-note">{t('No card needed')}</p>}
                  {plan.id === 'pro' && <p className="lp-price-note">{t('or {price} billed yearly', { price: '$59.99' })} <em>{t('Save 50%')}</em></p>}
                  {plan.id === 'family' && <p className="lp-price-note">{t('for up to 4 people')}</p>}
                </div>
                <ul className="lp-plan-list">
                  {plan.features.map((feature) => (
                    <li key={feature}><Check size={16} aria-hidden="true" /><span>{t(feature)}</span></li>
                  ))}
                </ul>
                <Link to="/start" className={`lp-btn ${plan.id === 'pro' ? 'lp-btn-accent' : 'lp-btn-secondary'} lp-btn-block`}>{t(plan.cta)}</Link>
              </li>
            ))}
          </ul>
          <p className="lp-pricing-note">{t('*Pro AI features are unlimited within a fair-use limit — 50 AI requests per 24 hours by default — so coaching stays fast for everyone. Prices in USD. Cancel anytime.')}</p>
        </section>

        <section ref={faqReveal.ref} className={`lp-section lp-faq${faqReveal.inView ? ' is-visible' : ''}`} id="faq" aria-labelledby="lp-faq-title">
          <div className="lp-section-head">
            <h2 id="lp-faq-title">{t('FAQ')}</h2>
            <p>{t('Short answers before you start.')}</p>
          </div>
          <div className="lp-faq-list">
            {FAQS.map((item, index) => {
              const open = openFaq === item.q
              const buttonId = `lp-faq-button-${index}`
              const panelId = `lp-faq-panel-${index}`
              return (
                <div className={`lp-faq-item${open ? ' is-open' : ''}`} key={item.q}>
                  <button
                    type="button"
                    className="lp-faq-q"
                    id={buttonId}
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => setOpenFaq(open ? null : item.q)}
                  >
                    <span>{t(item.q)}</span>
                    <ChevronDown className="lp-faq-chevron" size={20} aria-hidden="true" />
                  </button>
                  <div className="lp-faq-a" id={panelId} role="region" aria-labelledby={buttonId} hidden={!open}>
                    <p>{t(item.a)}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <Link to="/" className="lp-brand lp-footer-brand" aria-label={t('OkiFit home')}>
            <span className="lp-brand-mark" aria-hidden="true"><Activity size={18} strokeWidth={2.4} /></span>
            <span className="lp-brand-name">okifit</span>
          </Link>
          <nav className="lp-footer-links" aria-label={t('Footer')}>
            <a href="/privacypolicy.html">{t('Privacy')}</a>
            <Link to="/delete-account">{t('Delete account')}</Link>
            <a href="mailto:support@okimonkey.com">support@okimonkey.com</a>
          </nav>
          <p className="lp-copy">{t('© {year} OkiMonkey', { year: new Date().getFullYear() })}</p>
        </div>
      </footer>

      {showAuth && (
        <Modal title={t('Sign in')} onClose={() => setShowAuth(false)}>
          <AuthForm initialMode="login" onDone={() => setShowAuth(false)} />
        </Modal>
      )}
    </div>
  )
}
