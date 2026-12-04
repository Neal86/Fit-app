import { useState } from 'react'
import { Activity, ChevronLeft, ChevronRight } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { defaultProfile } from '../data'
import { generatePlan } from '../lib/training'
import { ACTIVITY_LABEL, dailyTargets } from '../lib/nutrition'
import { today } from '../lib/dates'
import { fromDisplayHeight, fromDisplayWeight, hUnit, toDisplayHeight, toDisplayWeight, wUnit } from '../lib/units'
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
  const { state, update } = useStore()
  const [step, setStep] = useState(0)
  const [form, setForm] = useState<Profile>({ ...defaultProfile, ...state.profile })
  const [showAuth, setShowAuth] = useState(false)
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setForm((f) => ({ ...f, [key]: value }))
  const thisYear = new Date().getFullYear()
  const unit = form.unit

  const finish = () => {
    const profile = { ...form, name: form.name.trim(), onboardingComplete: true }
    update((s) => ({
      ...s,
      profile,
      workouts: generatePlan(profile),
      planSource: 'generated',
      weightHistory: [...s.weightHistory.filter((w) => w.date !== today()), { id: uid(), date: today(), weightKg: profile.weightKg }],
    }), 'Your plan is ready')
  }

  const steps = [
    {
      title: 'About you',
      text: 'Used to estimate your energy needs. Everything stays on this device unless you turn on sync.',
      valid: form.name.trim().length > 0 && form.heightCm >= 120 && form.heightCm <= 230 && form.weightKg >= 30 && form.weightKg <= 300 && form.birthYear >= thisYear - 100 && form.birthYear <= thisYear - 13,
      body: (
        <div className="form onboarding-form">
          <label className="span-2">First name<input required maxLength={40} value={form.name} onChange={(e) => set('name', e.target.value.trimStart())} autoComplete="given-name" /></label>
          <div className="span-2 field"><span>Units</span><Segmented label="Units" value={unit} onChange={(v) => set('unit', v)} options={[{ value: 'metric', label: 'kg / cm' }, { value: 'imperial', label: 'lb / in' }]} /></div>
          <div className="field"><span>Sex (for energy estimates)</span><Segmented label="Sex" value={form.sex} onChange={(v) => set('sex', v)} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }]} /></div>
          <label>Birth year<input type="number" inputMode="numeric" min={thisYear - 100} max={thisYear - 13} value={form.birthYear} onChange={(e) => set('birthYear', Number(e.target.value))} /></label>
          <label>Height ({hUnit(unit)})<input type="number" inputMode="decimal" value={toDisplayHeight(form.heightCm, unit)} onChange={(e) => set('heightCm', fromDisplayHeight(Number(e.target.value), unit))} /></label>
          <label>Weight ({wUnit(unit)})<input type="number" inputMode="decimal" step=".1" value={toDisplayWeight(form.weightKg, unit)} onChange={(e) => set('weightKg', fromDisplayWeight(Number(e.target.value), unit))} /></label>
          {form.birthYear > thisYear - 13 && <p className="form-note warn span-2">FitFlow is for people aged 13 and over.</p>}
        </div>
      ),
    },
    {
      title: 'Your goal',
      text: 'Your goal shapes both the training plan and your daily nutrition targets.',
      valid: true,
      body: (
        <div className="form onboarding-form">
          <div className="choice-grid span-2" role="radiogroup" aria-label="Primary goal">
            {GOALS.map((g) => (
              <button type="button" role="radio" aria-checked={form.goal === g.value} key={g.value} className={`choice${form.goal === g.value ? ' active' : ''}`} onClick={() => set('goal', g.value)}>
                <strong>{g.value}</strong><span>{g.text}</span>
              </button>
            ))}
          </div>
          <label className="span-2">Daily activity outside workouts
            <select value={form.activityLevel} onChange={(e) => set('activityLevel', e.target.value as ActivityLevel)}>
              {(Object.keys(ACTIVITY_LABEL) as ActivityLevel[]).map((k) => <option key={k} value={k}>{ACTIVITY_LABEL[k]}</option>)}
            </select>
          </label>
          {(form.goal === 'Lose fat' || form.goal === 'Build muscle') && <>
            <label>Target weight ({wUnit(unit)}) <small>optional</small><input type="number" inputMode="decimal" step=".1" value={form.targetWeightKg ? toDisplayWeight(form.targetWeightKg, unit) : ''} onChange={(e) => set('targetWeightKg', e.target.value ? fromDisplayWeight(Number(e.target.value), unit) : undefined)} /></label>
            <label>Target date <small>optional</small><input type="date" min={today()} value={form.targetDate ?? ''} onChange={(e) => set('targetDate', e.target.value || undefined)} /></label>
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
          <label>Experience<select value={form.level} onChange={(e) => set('level', e.target.value as Level)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
          <label>Equipment<select value={form.equipment} onChange={(e) => set('equipment', e.target.value as Equipment)}><option value="gym">Full gym</option><option value="dumbbells">Dumbbells at home</option><option value="bodyweight">No equipment</option></select></label>
          <label>Sessions per week<input type="number" min={1} max={7} value={form.weeklyTarget} onChange={(e) => set('weeklyTarget', Number(e.target.value))} /></label>
          <label>Minutes per session<select value={form.sessionMinutes} onChange={(e) => set('sessionMinutes', Number(e.target.value))}>{[20, 30, 45, 60, 75, 90].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
        </div>
      ),
    },
  ]

  const preview = step === steps.length
  const targets = dailyTargets(form)
  const plan = preview ? generatePlan(form) : []
  const current = steps[step]

  return (
    <main className="onboarding">
      <div className="onboarding-card">
        <div className="brand onboarding-brand"><span className="brand-mark"><Activity /></span><span>FitFlow</span></div>
        <div className="steps" aria-label={`Step ${Math.min(step + 1, steps.length + 1)} of ${steps.length + 1}`}>{[...steps, null].map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
        {!preview ? <>
          <span className="eyebrow">Step {step + 1} of {steps.length + 1}</span>
          <h1>{current.title}</h1>
          <p>{current.text}</p>
          <form onSubmit={(e) => { e.preventDefault(); if (current.valid) setStep(step + 1) }}>
            {current.body}
            <div className="onboarding-actions">
              {step > 0 && <button type="button" className="secondary-button" onClick={() => setStep(step - 1)}><ChevronLeft size={18} />Back</button>}
              <button className="primary-button" type="submit" disabled={!current.valid}>Continue <ChevronRight size={18} /></button>
            </div>
          </form>
          {step === 0 && <button className="link-button" onClick={() => setShowAuth(true)}>I already have an account</button>}
        </> : <>
          <span className="eyebrow">Your starting plan</span>
          <h1>Ready, {form.name}.</h1>
          <div className="preview-grid">
            <div className="preview-box"><small>Daily calories</small><strong>{targets.kcal.toLocaleString()} kcal</strong><span>P {targets.protein} g · C {targets.carbs} g · F {targets.fat} g</span></div>
            <div className="preview-box"><small>Training</small><strong>{plan.length} sessions / week</strong><span>{plan.map((w) => w.title).join(' · ')}</span></div>
          </div>
          {targets.warnings.map((w) => <p key={w} className="form-note warn">{w}</p>)}
          <p className="form-note">Estimates only, not medical advice. Check with a doctor before starting if you have a health condition, are pregnant, or have an injury.</p>
          <div className="onboarding-actions">
            <button type="button" className="secondary-button" onClick={() => setStep(step - 1)}><ChevronLeft size={18} />Back</button>
            <button className="primary-button" onClick={finish}>Start training <ChevronRight size={18} /></button>
          </div>
        </>}
      </div>
      {showAuth && <Modal title="Sign in" onClose={() => setShowAuth(false)}><AuthForm initialMode="login" onDone={() => setShowAuth(false)} /></Modal>}
    </main>
  )
}
