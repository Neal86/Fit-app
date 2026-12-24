import { PwaInstallLink } from '../components/Pwa'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, Check, ChevronRight, Languages } from 'lucide-react'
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
import { OnboardingProgress } from '../components/onboarding/Progress'
import { StepShell } from '../components/onboarding/StepShell'
import { NumberStepper } from '../components/onboarding/NumberStepper'
import { AboutArt, ActivityArt, ActivityIcon, EquipmentIcon, GoalArt, GoalIcon, PlanArt, RhythmArt } from '../components/onboarding/Illustrations'
import '../onboarding.css'

const GOALS: { value: Goal; text: string }[] = [
  { value: 'Lose fat', text: 'Lose fat while keeping muscle' },
  { value: 'Build muscle', text: 'Get stronger and add muscle' },
  { value: 'Improve endurance', text: 'Improve stamina and cardio fitness' },
  { value: 'Stay active', text: 'Feel good and build a habit' },
]

const EQUIPMENT: { value: Equipment; label: string }[] = [
  { value: 'gym', label: 'Full gym' },
  { value: 'dumbbells', label: 'Dumbbells at home' },
  { value: 'bodyweight', label: 'No equipment' },
]

const LEVELS: Level[] = ['Beginner', 'Intermediate', 'Advanced']
const LEVEL_DETAILS: Record<Level, string> = {
  Beginner: 'New or returning after a break',
  Intermediate: 'Training regularly for 6+ months',
  Advanced: 'Years of consistent training',
}
const ACTIVITY_LEVELS: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'active']
const MINUTES = [20, 30, 45, 60, 75, 90]
const SESSIONS = [1, 2, 3, 4, 5, 6, 7]

const TOTAL_STEPS = 5
const GOAL_ADVANCE_MS = 250
const GENERATE_MS = 750
const GENERATE_STEP_MS = 250
const GENERATE_PHASES = ['Reading your training rhythm...', 'Balancing calories and macros...', 'Building your weekly plan...']

function CheckBadge() {
  return <span className="ob-check" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
}

/** Enter/Space activation for option cards so keyboard use is explicit and consistent. */
function selectOnKey(e: KeyboardEvent<HTMLButtonElement>, select: () => void) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    select()
  }
}

export default function Onboarding() {
  const { state, update, billing } = useStore()
  const { t, tc, lang } = useI18n()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState<'forward' | 'back'>('forward')
  const [form, setForm] = useState<Profile>({ ...defaultProfile, ...state.profile })
  const [showAuth, setShowAuth] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [genPhase, setGenPhase] = useState(0)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const advanceTimer = useRef<number | undefined>(undefined)
  const prevStep = useRef(step)
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setForm((f) => ({ ...f, [key]: value }))
  const thisYear = new Date().getFullYear()
  const minBirthYear = thisYear - 100
  const maxBirthYear = thisYear - 13
  const unit = form.unit

  const switchLang = () => update((s) => ({ ...s, preferences: { ...s.preferences, language: lang === 'zh' ? 'en' : 'zh' } }))

  const reducedMotion = () =>
    state.preferences.reducedMotion ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
    document.documentElement.dataset.motion === 'reduced'

  const clearAdvance = () => {
    if (advanceTimer.current !== undefined) {
      window.clearTimeout(advanceTimer.current)
      advanceTimer.current = undefined
    }
  }

  const goTo = (next: number, dir: 'forward' | 'back') => {
    clearAdvance()
    setDirection(dir)
    if (next === TOTAL_STEPS - 1) {
      if (reducedMotion()) {
        setGenerating(false)
        setGenPhase(GENERATE_PHASES.length - 1)
      } else {
        setGenPhase(0)
        setGenerating(true)
      }
    } else {
      setGenerating(false)
    }
    setStep(next)
  }

  const chooseGoal = (goal: Goal) => {
    set('goal', goal)
    clearAdvance()
    advanceTimer.current = window.setTimeout(() => {
      advanceTimer.current = undefined
      goTo(1, 'forward')
    }, GOAL_ADVANCE_MS)
  }

  useEffect(() => () => {
    if (advanceTimer.current !== undefined) window.clearTimeout(advanceTimer.current)
  }, [])

  useEffect(() => {
    if (!generating) return
    const first = window.setTimeout(() => setGenPhase(1), GENERATE_STEP_MS)
    const second = window.setTimeout(() => setGenPhase(GENERATE_PHASES.length - 1), GENERATE_STEP_MS * 2)
    const done = window.setTimeout(() => setGenerating(false), GENERATE_MS)
    return () => {
      window.clearTimeout(first)
      window.clearTimeout(second)
      window.clearTimeout(done)
    }
  }, [generating])

  useEffect(() => {
    if (prevStep.current === step) return
    prevStep.current = step
    headingRef.current?.focus()
  }, [step])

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

  const aboutValid = form.name.trim().length > 0 && form.heightCm >= 120 && form.heightCm <= 230 && form.weightKg >= 30 && form.weightKg <= 300 && form.birthYear >= minBirthYear && form.birthYear <= maxBirthYear
  const trainingValid = form.weeklyTarget >= 1 && form.weeklyTarget <= 7
  const showTargets = form.goal === 'Lose fat' || form.goal === 'Build muscle'

  const preview = step === TOTAL_STEPS - 1
  const targets = dailyTargets(form)
  const plan = preview ? generatePlan(form) : []
  const projection = (() => {
    if (!preview || !targets.weeklyChangeKg) return undefined
    const weekly = targets.weeklyChangeKg
    const typedTarget = form.targetWeightKg
    const typedAligned = typedTarget !== undefined && Math.abs(typedTarget - form.weightKg) >= 0.5 && Math.sign(typedTarget - form.weightKg) === Math.sign(weekly)
    // When no target weight is given, project 12 weeks at the same pace the plan already uses.
    const targetWeightKg = typedAligned && typedTarget !== undefined ? typedTarget : Math.round((form.weightKg + weekly * 12) * 10) / 10
    const delta = targetWeightKg - form.weightKg
    if (Math.abs(delta) < 0.5) return undefined
    const weeks = delta / weekly
    return { targetWeightKg, date: localDate(new Date(Date.now() + weeks * 7 * 86400000)), losing: delta < 0 }
  })()
  const macroCalories = targets.protein * 4 + targets.carbs * 4 + targets.fat * 9
  const macroPct = {
    protein: macroCalories > 0 ? (targets.protein * 4 * 100) / macroCalories : 33,
    carbs: macroCalories > 0 ? (targets.carbs * 4 * 100) / macroCalories : 33,
    fat: macroCalories > 0 ? (targets.fat * 9 * 100) / macroCalories : 34,
  }

  let heading: string
  let lead = ''
  let art: ReactNode
  let body: ReactNode

  if (step === 0) {
    heading = t('Your goal')
    lead = t('Your goal shapes both the training plan and your daily nutrition targets.')
    art = <GoalArt />
    body = (
      <form className="ob-step-form" onSubmit={(e) => { e.preventDefault(); goTo(1, 'forward') }}>
        <div className="ob-goal-grid" role="radiogroup" aria-label={t('Primary goal')}>
          {GOALS.map((g) => {
            const selected = form.goal === g.value
            return (
              <button key={g.value} type="button" role="radio" aria-checked={selected} className="ob-card ob-goal" onClick={() => chooseGoal(g.value)} onKeyDown={(e) => selectOnKey(e, () => chooseGoal(g.value))}>
                <span className="ob-icon" aria-hidden="true"><GoalIcon goal={g.value} /></span>
                <strong>{t(g.value)}</strong>
                <span className="ob-goal-text">{t(g.text)}</span>
                <CheckBadge />
              </button>
            )
          })}
        </div>
        <div className="ob-actions">
          <button className="primary-button" type="submit">{t('Continue')}<ChevronRight size={18} aria-hidden="true" /></button>
        </div>
        <button type="button" className="link-button ob-account-link" onClick={() => setShowAuth(true)}>{t('I already have an account')}</button>
        <p className="ob-privacy">
          {t('Guest logs stay on this device.')}
          {' '}<a href="/privacypolicy.html" target="_blank" rel="noreferrer">{t('Privacy')}</a>
        </p>
      </form>
    )
  } else if (step === 1) {
    heading = t('About you')
    lead = t('Used to estimate your energy needs. Everything stays on this device unless you turn on sync.')
    art = <AboutArt />
    body = (
      <form className="ob-form" onSubmit={(e) => { e.preventDefault(); if (aboutValid) goTo(2, 'forward') }}>
        <label className="ob-span">{t('First name')}<input required maxLength={40} value={form.name} onChange={(e) => set('name', e.target.value.trimStart())} autoComplete="given-name" /></label>
        <div className="ob-field"><span>{t('Sex (for energy estimates)')}</span><Segmented label={t('Sex')} value={form.sex} onChange={(v) => set('sex', v)} options={[{ value: 'female', label: t('Female') }, { value: 'male', label: t('Male') }]} /></div>
        <NumberStepper
          id="ob-birth-year"
          label={t('Birth year')}
          value={form.birthYear}
          onChange={(v) => set('birthYear', v ?? 0)}
          fallback={thisYear - 30}
          min={minBirthYear}
          max={maxBirthYear}
          inputMode="numeric"
        />
        <div className="ob-field ob-span"><span>{t('Units')}</span><Segmented label={t('Units')} value={unit} onChange={(v) => set('unit', v)} options={[{ value: 'metric', label: 'kg / cm' }, { value: 'imperial', label: 'lb / in' }]} /></div>
        <NumberStepper
          id="ob-height"
          label={t('Height ({u})', { u: hUnit(unit) })}
          unit={hUnit(unit)}
          value={toDisplayHeight(form.heightCm, unit)}
          onChange={(v) => set('heightCm', fromDisplayHeight(v ?? 0, unit))}
          fallback={toDisplayHeight(175, unit)}
          step={1}
          min={unit === 'imperial' ? 48 : 120}
          max={unit === 'imperial' ? 90 : 230}
          inputMode="decimal"
        />
        <NumberStepper
          id="ob-weight"
          label={t('Weight ({u})', { u: wUnit(unit) })}
          unit={wUnit(unit)}
          value={toDisplayWeight(form.weightKg, unit)}
          onChange={(v) => set('weightKg', fromDisplayWeight(v ?? 0, unit))}
          fallback={toDisplayWeight(72, unit)}
          step={1}
          min={unit === 'imperial' ? 66 : 30}
          max={unit === 'imperial' ? 660 : 300}
          inputMode="decimal"
        />
        {showTargets && <>
          <NumberStepper
            id="ob-target-weight"
            label={t('Target weight ({u})', { u: wUnit(unit) })}
            hint={t('optional')}
            unit={wUnit(unit)}
            value={form.targetWeightKg === undefined ? undefined : toDisplayWeight(form.targetWeightKg, unit)}
            onChange={(v) => set('targetWeightKg', v === undefined ? undefined : fromDisplayWeight(v, unit))}
            fallback={toDisplayWeight(form.weightKg, unit)}
            allowEmpty
            step={1}
            min={unit === 'imperial' ? 66 : 30}
            max={unit === 'imperial' ? 660 : 300}
            inputMode="decimal"
          />
          <label><span>{t('Target date')} <small>{t('optional')}</small></span><input type="date" min={today()} value={form.targetDate ?? ''} onChange={(e) => set('targetDate', e.target.value || undefined)} /></label>
        </>}
        {form.birthYear > maxBirthYear && <p className="ob-note warn ob-span" role="status">{t('okifit is for people aged 13 and over.')}</p>}
        {form.birthYear < minBirthYear && <p className="ob-note warn ob-span" role="status">{t('Enter a birth year between {min} and {max}.', { min: minBirthYear, max: maxBirthYear })}</p>}
        <div className="ob-actions ob-span">
          <button className="primary-button" type="submit" disabled={!aboutValid}>{t('Continue')}<ChevronRight size={18} aria-hidden="true" /></button>
        </div>
      </form>
    )
  } else if (step === 2) {
    heading = t('Training rhythm')
    lead = t('We build your weekly plan from this. You can regenerate or ask the AI coach to adjust it later.')
    art = <RhythmArt />
    body = (
      <form className="ob-step-form" onSubmit={(e) => { e.preventDefault(); if (trainingValid) goTo(3, 'forward') }}>
        <div className="ob-fields">
          <div className="ob-field">
            <span>{t('Sessions per week')}</span>
            <div className="ob-chips ob-chips-7" role="radiogroup" aria-label={t('Sessions per week')}>
              {SESSIONS.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={form.weeklyTarget === n} className="ob-chip" onClick={() => set('weeklyTarget', n)} onKeyDown={(e) => selectOnKey(e, () => set('weeklyTarget', n))}>{n}</button>
              ))}
            </div>
          </div>
          <div className="ob-field">
            <span>{t('Minutes per session')}</span>
            <div className="ob-chips" role="radiogroup" aria-label={t('Minutes per session')}>
              {MINUTES.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={form.sessionMinutes === m} className="ob-chip" aria-label={t('{n} min', { n: m })} onClick={() => set('sessionMinutes', m)} onKeyDown={(e) => selectOnKey(e, () => set('sessionMinutes', m))}>{m}</button>
              ))}
            </div>
          </div>
          <div className="ob-field">
            <span>{t('Equipment')}</span>
            <div className="ob-equip-grid" role="radiogroup" aria-label={t('Equipment')}>
              {EQUIPMENT.map((e) => (
                <button key={e.value} type="button" role="radio" aria-checked={form.equipment === e.value} className="ob-card ob-equip" onClick={() => set('equipment', e.value)} onKeyDown={(ev) => selectOnKey(ev, () => set('equipment', e.value))}>
                  <span className="ob-icon" aria-hidden="true"><EquipmentIcon equipment={e.value} /></span>
                  <strong>{t(e.label)}</strong>
                  <CheckBadge />
                </button>
              ))}
            </div>
          </div>
          <div className="ob-field">
            <span>{t('Experience')}</span>
            <div className="ob-level-grid" role="radiogroup" aria-label={t('Experience')}>
              {LEVELS.map((level) => {
                const selected = form.level === level
                return (
                  <button
                    key={level}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className="ob-card ob-level"
                    onClick={() => set('level', level)}
                    onKeyDown={(e) => selectOnKey(e, () => set('level', level))}
                  >
                    <strong>{t(level)}</strong>
                    <span className="ob-level-text">{t(LEVEL_DETAILS[level])}</span>
                    <CheckBadge />
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        <div className="ob-actions">
          <button className="primary-button" type="submit" disabled={!trainingValid}>{t('Continue')}<ChevronRight size={18} aria-hidden="true" /></button>
        </div>
        <div className="ob-alt"><button type="button" className="link-button" onClick={finish}>{t('Start now and customize later')}</button></div>
      </form>
    )
  } else if (step === 3) {
    heading = t('Daily activity and food')
    lead = t('How active you are outside workouts shapes your daily calories. Food preferences can be changed later.')
    art = <ActivityArt />
    body = (
      <form className="ob-step-form" onSubmit={(e) => { e.preventDefault(); goTo(4, 'forward') }}>
        <div className="ob-activity-grid" role="radiogroup" aria-label={t('Daily activity outside workouts')}>
          {ACTIVITY_LEVELS.map((level) => {
            const selected = form.activityLevel === level
            return (
              <button key={level} type="button" role="radio" aria-checked={selected} className="ob-card ob-activity" onClick={() => set('activityLevel', level)} onKeyDown={(e) => selectOnKey(e, () => set('activityLevel', level))}>
                <span className="ob-icon" aria-hidden="true"><ActivityIcon level={level} /></span>
                <strong>{t(ACTIVITY_LABEL[level])}</strong>
                <CheckBadge />
              </button>
            )
          })}
        </div>
        <div className="ob-actions ob-actions-split">
          <button type="button" className="link-button ob-skip" onClick={() => goTo(4, 'forward')}>{t('Skip')}</button>
          <button className="primary-button" type="submit">{t('Continue')}<ChevronRight size={18} aria-hidden="true" /></button>
        </div>
        <div className="ob-alt"><button type="button" className="link-button" onClick={finish}>{t('Start now and customize later')}</button></div>
      </form>
    )
  } else if (generating) {
    heading = t('Building your weekly plan...')
    art = <PlanArt />
    body = (
      <div className="ob-generating" aria-busy="true">
        <p className="ob-generating-text" role="status" aria-live="polite">{t(GENERATE_PHASES[genPhase])}</p>
        <div className="ob-gen-track" aria-hidden="true"><i /></div>
      </div>
    )
  } else {
    heading = t('Your plan is ready')
    lead = t('Ready, {name}.', { name: form.name.trim() || form.name })
    art = <PlanArt />
    body = (
      <form className="ob-step-form ob-reveal" onSubmit={(e) => { e.preventDefault(); finish() }}>
        {projection && <div className="projection ob-projection">
          <span>{t('Your projected progress')}</span>
          <strong>{t('{w} by {date}', { w: fmtWeight(projection.targetWeightKg, unit), date: shortDate(projection.date) })}</strong>
          <ProjectionChart from={fmtWeight(form.weightKg, unit)} to={fmtWeight(projection.targetWeightKg, unit)} losing={projection.losing} />
          <small>{t('At a steady {rate} per week. Most people see the first changes within 2–3 weeks.', { rate: fmtWeight(Math.abs(targets.weeklyChangeKg), unit) })}</small>
        </div>}
        <div className="preview-grid ob-preview-grid">
          <div className="preview-box ob-preview-box">
            <small>{t('Daily calories')}</small>
            <strong>{targets.kcal.toLocaleString()} kcal</strong>
            <div className="ob-macro-split" aria-hidden="true">
              <i className="protein" style={{ width: `${macroPct.protein}%` }} />
              <i className="carbs" style={{ width: `${macroPct.carbs}%` }} />
              <i className="fat" style={{ width: `${macroPct.fat}%` }} />
            </div>
            <span>{t('P {p} g · C {c} g · F {f} g', { p: targets.protein, c: targets.carbs, f: targets.fat })}</span>
          </div>
          <div className="preview-box ob-preview-box"><small>{t('Training')}</small><strong>{t('{n} sessions / week', { n: plan.length })}</strong><span>{plan.map((w) => tc(w.day)).join(' · ')}</span></div>
        </div>
        <ul className="ob-session-list" aria-label={t('Weekly sessions')}>
          {plan.map((w) => (
            <li key={w.id}>
              <span className="ob-session-day">{tc(w.day)}</span>
              <strong>{tc(w.title)}</strong>
              <small>{t('{n} min', { n: w.duration })}</small>
            </li>
          ))}
        </ul>
        {targets.warnings.map((w) => <p key={w.text} className="ob-note warn">{t(w.text, w.params)}</p>)}
        <p className="ob-note">{t('Estimates only, not medical advice. Check with a doctor before starting if you have a health condition, are pregnant, or have an injury.')}</p>
        <div className="ob-actions">
          <button className="primary-button" type="submit">{t('Start my plan')}<ChevronRight size={18} aria-hidden="true" /></button>
        </div>
        <div className="ob-alt">
          <button type="button" className="link-button" onClick={finish}>{t('Start now and customize later')}</button>
          <button type="button" className="link-button" onClick={finish}>{t('Start training')}</button>
        </div>
      </form>
    )
  }

  return (
    <main className="onboarding ob">
      <div className="onboarding-card">
        <div className="onboarding-top ob-top">
          <div className="brand onboarding-brand"><span className="brand-mark"><Activity size={20} aria-hidden="true" /></span><span>okifit</span></div>
          <button type="button" className="lang-switch" onClick={switchLang}><Languages size={16} aria-hidden="true" />{lang === 'zh' ? 'English' : '中文'}</button>
        </div>
        <OnboardingProgress step={step} total={TOTAL_STEPS} onBack={step > 0 ? () => goTo(step - 1, 'back') : undefined} />
        <StepShell key={step} direction={direction} headingRef={headingRef} heading={heading} lead={lead} art={art}>
          {body}
        </StepShell>
        <div className="ob-footer"><PwaInstallLink compact /></div>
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
    <svg className="projection-chart ob-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${from} → ${to}`}>
      <path className="ob-chart-area" d={area} />
      <polyline className="ob-chart-line" points={pts.join(' ')} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="ob-chart-dot" cx="16" cy={losing ? 18 : 94} r="5" />
      <circle className="ob-chart-dot end" cx={w - 16} cy={losing ? 94 : 18} r="6" />
      <text x="16" y={losing ? 10 : 112} className="proj-label">{from}</text>
      <text x={w - 16} y={losing ? 112 : 10} textAnchor="end" className="proj-label strong">{to}</text>
    </svg>
  )
}
