import { PwaInstallLink } from '../components/Pwa'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, ChevronLeft, ChevronRight, Languages } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { defaultProfile } from '../data'
import { generatePlan } from '../lib/training'
import { ACTIVITY_LABEL, dailyTargets } from '../lib/nutrition'
import { localDate, shortDate, today } from '../lib/dates'
import { track } from '../lib/telemetry'
import { fmtWeight, fromDisplayHeight, fromDisplayWeight, hUnit, toDisplayHeight, toDisplayWeight, wUnit } from '../lib/units'
import type { ActivityLevel, Equipment, Goal, Level, Profile } from '../types'
import { Modal, Segmented } from '../components/ui'
import { AuthForm } from '../components/AuthForm'

const GOALS: { value: Goal; text: string }[] = [
  { value: 'Lose fat', text: 'Lose fat while keeping muscle' },
  { value: 'Build muscle', text: 'Get stronger and add muscle' },
  { value: 'Improve endurance', text: 'Improve stamina and cardio fitness' },
  { value: 'Stay active', text: 'Feel good and build a habit' },
]

export default function Onboarding() {
  const { state, update, billing } = useStore()
  const { t, tc, lang } = useI18n()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [form, setForm] = useState<Profile>({ ...defaultProfile, ...state.profile })
  const [showAuth, setShowAuth] = useState(false)
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setForm((f) => ({ ...f, [key]: value }))
  const thisYear = new Date().getFullYear()
  const unit = form.unit

  const switchLang = () => update((s) => ({ ...s, preferences: { ...s.preferences, language: lang === 'zh' ? 'en' : 'zh' } }))

  const finish = () => {
    const profile = { ...form, name: form.name.trim(), onboardingComplete: true }
    // Route first, so the dashboard does not flash before the one-time Pro offer.
    if (sessionStorage.getItem('oki-challenge-invite')) navigate('/challenges', { replace: true })
    else if (billing?.enabled && !state.preferences.proOfferSeen) navigate('/pro?welcome=1', { replace: true })
    update((s) => ({
      ...s,
      profile,
      workouts: generatePlan(profile),
      planSource: 'generated',
      weightHistory: [...s.weightHistory.filter((w) => w.date !== today()), { id: uid(), date: today(), weightKg: profile.weightKg }],
    }), t('Your plan is ready'))
    track('onboarding_complete')
  }

  const steps = [
    {
      title: 'About you',
      text: 'Used to estimate your energy needs. Everything stays on this device unless you turn on sync.',
      valid: form.name.trim().length > 0 && form.heightCm >= 120 && form.heightCm <= 230 && form.weightKg >= 30 && form.weightKg <= 300 && form.birthYear >= thisYear - 100 && form.birthYear <= thisYear - 13,
      body: (
        <div className="form onboarding-form">
          <label className="span-2">{t('First name')}<input required maxLength={40} value={form.name} onChange={(e) => set('name', e.target.value.trimStart())} autoComplete="given-name" /></label>
          <div className="span-2 field"><span>{t('Units')}</span><Segmented label={t('Units')} value={unit} onChange={(v) => set('unit', v)} options={[{ value: 'metric', label: 'kg / cm' }, { value: 'imperial', label: 'lb / in' }]} /></div>
          <div className="field"><span>{t('Sex (for energy estimates)')}</span><Segmented label={t('Sex')} value={form.sex} onChange={(v) => set('sex', v)} options={[{ value: 'female', label: t('Female') }, { value: 'male', label: t('Male') }]} /></div>
          <label>{t('Birth year')}<input type="number" inputMode="numeric" min={thisYear - 100} max={thisYear - 13} value={form.birthYear} onChange={(e) => set('birthYear', Number(e.target.value))} /></label>
          <label>{t('Height ({u})', { u: hUnit(unit) })}<input type="number" inputMode="decimal" value={toDisplayHeight(form.heightCm, unit)} onChange={(e) => set('heightCm', fromDisplayHeight(Number(e.target.value), unit))} /></label>
          <label>{t('Weight ({u})', { u: wUnit(unit) })}<input type="number" inputMode="decimal" step=".1" value={toDisplayWeight(form.weightKg, unit)} onChange={(e) => set('weightKg', fromDisplayWeight(Number(e.target.value), unit))} /></label>
          {form.birthYear > thisYear - 13 && <p className="form-note warn span-2">{t('okifit is for people aged 13 and over.')}</p>}
        </div>
      ),
    },
    {
      title: 'Your goal',
      text: 'Your goal shapes both the training plan and your daily nutrition targets.',
      valid: true,
      body: (
        <div className="form onboarding-form">
          <div className="choice-grid span-2" role="radiogroup" aria-label={t('Primary goal')}>
            {GOALS.map((g) => (
              <button type="button" role="radio" aria-checked={form.goal === g.value} key={g.value} className={`choice${form.goal === g.value ? ' active' : ''}`} onClick={() => set('goal', g.value)}>
                <strong>{t(g.value)}</strong><span>{t(g.text)}</span>
              </button>
            ))}
          </div>
          <label className="span-2">{t('Daily activity outside workouts')}
            <select value={form.activityLevel} onChange={(e) => set('activityLevel', e.target.value as ActivityLevel)}>
              {(Object.keys(ACTIVITY_LABEL) as ActivityLevel[]).map((k) => <option key={k} value={k}>{t(ACTIVITY_LABEL[k])}</option>)}
            </select>
          </label>
          {(form.goal === 'Lose fat' || form.goal === 'Build muscle') && <>
            <label>{t('Target weight ({u})', { u: wUnit(unit) })} <small>{t('optional')}</small><input type="number" inputMode="decimal" step=".1" value={form.targetWeightKg ? toDisplayWeight(form.targetWeightKg, unit) : ''} onChange={(e) => set('targetWeightKg', e.target.value ? fromDisplayWeight(Number(e.target.value), unit) : undefined)} /></label>
            <label>{t('Target date')} <small>{t('optional')}</small><input type="date" min={today()} value={form.targetDate ?? ''} onChange={(e) => set('targetDate', e.target.value || undefined)} /></label>
          </>}
        </div>
      ),
    },
    {
      title: 'Training setup',
      text: 'We build your weekly plan from this. You can regenerate or ask the AI coach to adjust it later.',
      valid: form.weeklyTarget >= 1 && form.weeklyTarget <= 7,
      body: (
        <div className="form onboarding-form">
          <label>{t('Experience')}<select value={form.level} onChange={(e) => set('level', e.target.value as Level)}>{(['Beginner', 'Intermediate', 'Advanced'] as const).map((l) => <option key={l} value={l}>{t(l)}</option>)}</select></label>
          <label>{t('Equipment')}<select value={form.equipment} onChange={(e) => set('equipment', e.target.value as Equipment)}><option value="gym">{t('Full gym')}</option><option value="dumbbells">{t('Dumbbells at home')}</option><option value="bodyweight">{t('No equipment')}</option></select></label>
          <label>{t('Sessions per week')}<input type="number" min={1} max={7} value={form.weeklyTarget} onChange={(e) => set('weeklyTarget', Number(e.target.value))} /></label>
          <label>{t('Minutes per session')}<select value={form.sessionMinutes} onChange={(e) => set('sessionMinutes', Number(e.target.value))}>{[20, 30, 45, 60, 75, 90].map((m) => <option key={m} value={m}>{t('{n} min', { n: m })}</option>)}</select></label>
        </div>
      ),
    },
  ]

  const preview = step === steps.length
  const targets = dailyTargets(form)
  const plan = preview ? generatePlan(form) : []
  const current = steps[step]
  const projection = (() => {
    if (!preview || !form.targetWeightKg || !targets.weeklyChangeKg) return undefined
    const delta = form.targetWeightKg - form.weightKg
    if (Math.abs(delta) < 0.5 || Math.sign(delta) !== Math.sign(targets.weeklyChangeKg)) return undefined
    const weeks = delta / targets.weeklyChangeKg
    return { date: localDate(new Date(Date.now() + weeks * 7 * 86400000)), losing: delta < 0 }
  })()

  return (
    <main className="onboarding">
      <div className="onboarding-card">
        <div className="onboarding-top">
          <div className="brand onboarding-brand"><span className="brand-mark"><Activity /></span><span>okifit</span></div>
          <button type="button" className="lang-switch" onClick={switchLang}><Languages size={16} />{lang === 'zh' ? 'English' : '中文'}</button>
        </div>
        <PwaInstallLink compact />
        {step === 0 && <p className="form-note">
          {lang === 'zh' ? '访客记录保存在本机。' : 'Guest logs stay on this device.'}
          {' '}<a href="/privacypolicy.html" target="_blank" rel="noreferrer">{t('Privacy')}</a>
        </p>}
        <div className="steps" aria-label={t('Step {n} of {total}', { n: Math.min(step + 1, steps.length + 1), total: steps.length + 1 })}>{[...steps, null].map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
        {!preview ? <>
          <span className="eyebrow">{t('Step {n} of {total}', { n: step + 1, total: steps.length + 1 })}</span>
          <h1>{t(current.title)}</h1>
          <p>{t(current.text)}</p>
          <form onSubmit={(e) => { e.preventDefault(); if (current.valid) setStep(step + 1) }}>
            {current.body}
            <div className="onboarding-actions">
              {step > 0 && <button type="button" className="secondary-button" onClick={() => setStep(step - 1)}><ChevronLeft size={18} />{t('Back')}</button>}
              <button className="primary-button" type="submit" disabled={!current.valid}>{t('Continue')} <ChevronRight size={18} /></button>
            </div>
          </form>
          {step===2&&current.valid&&<button type="button" className="link-button" onClick={finish}>{lang==='zh'?'直接开始，稍后修改设置':'Start now and customize later'}</button>}
          {step === 0 && <button className="link-button" onClick={() => setShowAuth(true)}>{t('I already have an account')}</button>}
        </> : <>
          <span className="eyebrow">{t('Your starting plan')}</span>
          <h1>{t('Ready, {name}.', { name: form.name })}</h1>
          {projection && <div className="projection">
            <span>{t('Your projected progress')}</span>
            <strong>{t('{w} by {date}', { w: fmtWeight(form.targetWeightKg!, unit), date: shortDate(projection.date) })}</strong>
            <ProjectionChart from={fmtWeight(form.weightKg, unit)} to={fmtWeight(form.targetWeightKg!, unit)} losing={projection.losing} />
            <small>{t('At a steady {rate} per week. Most people see the first changes within 2–3 weeks.', { rate: fmtWeight(Math.abs(targets.weeklyChangeKg), unit) })}</small>
          </div>}
          <div className="preview-grid">
            <div className="preview-box"><small>{t('Daily calories')}</small><strong>{targets.kcal.toLocaleString()} kcal</strong><span>{t('P {p} g · C {c} g · F {f} g', { p: targets.protein, c: targets.carbs, f: targets.fat })}</span></div>
            <div className="preview-box"><small>{t('Training')}</small><strong>{t('{n} sessions / week', { n: plan.length })}</strong><span>{plan.map((w) => tc(w.title)).join(' · ')}</span></div>
          </div>
          {targets.warnings.map((w) => <p key={w.text} className="form-note warn">{t(w.text, w.params)}</p>)}
          <p className="form-note">{t('Estimates only, not medical advice. Check with a doctor before starting if you have a health condition, are pregnant, or have an injury.')}</p>
          <div className="onboarding-actions">
            <button type="button" className="secondary-button" onClick={() => setStep(step - 1)}><ChevronLeft size={18} />{t('Back')}</button>
            <button className="primary-button" onClick={finish}>{t('Start training')} <ChevronRight size={18} /></button>
          </div>
        </>}
      </div>
      {showAuth && <Modal title={t('Sign in')} onClose={() => setShowAuth(false)}><AuthForm initialMode="login" onDone={() => setShowAuth(false)} /></Modal>}
    </main>
  )
}

function ProjectionChart({ from, to, losing }: { from: string; to: string; losing: boolean }) {
  // Eased curve: faster early change that levels off, as real progress usually looks.
  const w = 320, h = 120
  const pts = Array.from({ length: 21 }, (_, i) => {
    const x = i / 20
    const eased = 1 - (1 - x) ** 1.6
    const y = losing ? 18 + eased * 76 : 94 - eased * 76
    return `${(16 + x * (w - 32)).toFixed(1)},${y.toFixed(1)}`
  })
  const area = `M16,${h} L${pts.join(' L')} L${w - 16},${h} Z`
  return (
    <svg className="projection-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${from} → ${to}`}>
      <defs><linearGradient id="proj" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#55d98b" stopOpacity=".35" /><stop offset="1" stopColor="#55d98b" stopOpacity="0" /></linearGradient></defs>
      <path d={area} fill="url(#proj)" />
      <polyline points={pts.join(' ')} fill="none" stroke="#15966d" strokeWidth="3" strokeLinecap="round" />
      <circle cx="16" cy={losing ? 18 : 94} r="5" fill="#15966d" />
      <circle cx={w - 16} cy={losing ? 94 : 18} r="6" fill="#55d98b" stroke="#15966d" strokeWidth="2" />
      <text x="16" y={losing ? 10 : 112} className="proj-label">{from}</text>
      <text x={w - 16} y={losing ? 112 : 10} textAnchor="end" className="proj-label strong">{to}</text>
    </svg>
  )
}
