import { allGoals, goalResult } from '../lib/goals'
import { DailyActions } from '../components/DailyActions'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Camera, Check, CheckCircle2, Circle, Droplets, Feather, Flame, Footprints, Lightbulb, MailWarning, Play, Plus, Scale, Sparkles, Timer, X } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { Ring } from '../components/ui'
import { estimateCalories, nextWorkout, WEEKDAYS } from '../lib/training'
import { dayTotals } from '../lib/nutrition'
import { dayTargets, proactiveInsights, readiness } from '../lib/coach'
import { DayTypeChip, InsightList, ReadinessCard } from '../components/CoachCards'
import { streak, weeklyReport } from '../lib/progress'
import { addDays, localDate, parseLocal, shortDate, startOfWeek, today } from '../lib/dates'
import { track } from '../lib/telemetry'
import { fmtWeight, fmtWeightDelta, fromDisplayWeight, toDisplayWeight, wUnit } from '../lib/units'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning, {name}' : h < 18 ? 'Good afternoon, {name}' : 'Good evening, {name}'
}

export default function Dashboard() {
  const { state, update, account, session, isPro, billing } = useStore()
  const { t, tm, tc, locale } = useI18n()
  const navigate = useNavigate()
  const p = state.profile
  const todayKey = today()
  const achievedGoals = allGoals(state).filter(g => goalResult(state, g)?.achieved).length
  const next = nextWorkout(state.workouts, state.logs)
  const report = useMemo(() => weeklyReport(state), [state])
  const targets = dayTargets(state, todayKey)
  const ready = readiness(state, todayKey)
  const hasInsights = proactiveInsights(state).length > 0
  const eaten = dayTotals(state.foodLog, todayKey)
  const days = streak(state)
  const water = state.water.filter((w) => w.date === todayKey).reduce((s, w) => s + w.ml, 0)
  const steps = state.healthSteps?.find((s) => s.date === todayKey)?.steps
  const doneToday = state.logs.filter((l) => localDate(new Date(l.completedAt)) === todayKey)
  const burned = doneToday.reduce((s, l) => s + l.calories, 0)
  const left = targets.kcal - eaten.kcal
  const active = state.activeSession && state.workouts.find((w) => w.id === state.activeSession?.workoutId)
  const isToday = next?.day === WEEKDAYS[new Date().getDay()]
  const [weighing, setWeighing] = useState(false)
  const [weight, setWeight] = useState(toDisplayWeight(p.weightKg, p.unit))

  // Week strip: Monday–Sunday with workout and food markers.
  const weekStart = localDate(startOfWeek(new Date()))
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStart, i)
    return {
      date: d,
      workout: state.logs.some((l) => localDate(new Date(l.completedAt)) === d),
      food: state.foodLog.some((f) => f.date === d),
      isToday: d === todayKey,
      future: d > todayKey,
    }
  })

  // Getting started: shown until done or dismissed.
  const checklist = [
    { done: state.foodLog.length > 0, label: 'Log your first meal', to: '/nutrition' },
    { done: state.logs.length > 0, label: 'Finish your first workout', to: next ? `/train/${next.id}` : '/train' },
    { done: state.weightHistory.length >= 2, label: 'Weigh in on two different days', action: () => setWeighing(true) },
    { done: !!session, label: 'Back up your data with a free account', to: '/profile' },
  ]
  const showChecklist = !state.preferences.checklistDismissed && checklist.some((c) => !c.done)

  // Weight sparkline from the last 14 weigh-ins.
  const recentWeights = state.weightHistory.slice(-14)
  const startWeight = state.weightHistory[0]?.weightKg ?? p.weightKg
  const goalProgress = p.targetWeightKg && Math.abs(p.targetWeightKg - startWeight) > 0.1
    ? Math.max(0, Math.min(100, Math.round(((startWeight - p.weightKg) / (startWeight - p.targetWeightKg)) * 100)))
    : undefined

  const logWeight = (e: React.FormEvent) => {
    e.preventDefault()
    const kg = Math.round(fromDisplayWeight(Number(weight), p.unit) * 10) / 10
    if (!(kg >= 30 && kg <= 300)) return
    update((s) => ({
      ...s,
      profile: { ...s.profile, weightKg: kg },
      weightHistory: [...s.weightHistory.filter((w) => w.date !== todayKey), { id: uid(), date: todayKey, weightKg: kg }].sort((a, b) => a.date.localeCompare(b.date)),
    }), t('Weight logged'))
    track('weight_logged')
    setWeighing(false)
  }

  const macro = (label: string, value: number, target: number, color: string) => (
    <div className="macro-mini">
      <i style={{ '--p': `${Math.min(100, (value / Math.max(1, target)) * 100)}%`, '--c': color } as React.CSSProperties} />
      <strong>{Math.max(0, Math.round(target - value))}g</strong>
      <span>{t('{macro} left', { macro: t(label) })}</span>
    </div>
  )

  return (
    <section className="today">
      <header className="today-head">
        <div>
          <span>{new Date().toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric' })}</span>
          <h1>{t(greeting(), { name: p.name })}</h1>
        </div>
        {days > 1 && <span className="streak-chip" title={t('{n}-day streak. Keep it going.', { n: days })}><Flame size={16} />{days}</span>}
      </header>

      {achievedGoals > 0 && <Link className="notice-banner" to="/progress">🎯 {t('Your goal achievement card is ready')}</Link>}
      <div className="week-strip" aria-label={t('This week')}>
        {week.map((d) => (
          <div key={d.date} className={`week-day${d.isToday ? ' today' : ''}${d.future ? ' future' : ''}`}>
            <span>{parseLocal(d.date).toLocaleDateString(locale, { weekday: 'narrow' })}</span>
            <b className={d.workout ? 'trained' : d.food ? 'logged' : ''}>{d.workout ? <Check size={14} /> : parseLocal(d.date).getDate()}</b>
          </div>
        ))}
      </div>

      {account && account.mail && !account.verified && (
        <Link to="/profile" className="notice-banner"><MailWarning size={18} /><span><strong>{t('Confirm your email')}</strong><small>{t('Check your inbox to unlock the AI coach and account recovery.')}</small></span></Link>
      )}
      {active && (
        <Link to={`/train/${active.id}`} className="resume-banner"><Play size={18} fill="currentColor" /><span><strong>{t('Workout in progress')}</strong><small>{t('{title} — tap to resume', { title: tc(active.title) })}</small></span></Link>
      )}

      <div className="workout-today">
        {next ? <>
          <div className="workout-today-info">
            <span className="pill">{doneToday.length ? t('Done today · up next') : isToday ? t("Today's workout") : t('Up next · {day}', { day: t(next.day) })}</span>
            <h2>{tc(next.title)}</h2>
            <div className="hero-meta"><span><Timer /> {t('{n} min', { n: next.duration })}</span><span><Flame /> ~{estimateCalories(next.kind ?? 'strength', next.duration, p.weightKg)} kcal</span><span>{t('{n} exercises', { n: next.exercises.length })}</span></div>
            {isToday && !doneToday.length && ready && ready.level !== 'green' && <p className="light-hint"><Feather size={14} />{t(ready.level === 'red' ? 'Recovery is low: the lighter version is suggested.' : 'Recovery is so-so: keep 1–2 reps in reserve.')}</p>}
          </div>
          <Link className="primary-button" to={`/train/${next.id}`}><Play size={17} fill="currentColor" />{t('Start')}</Link>
        </> : <><h2>{t('No plan yet')}</h2><Link className="primary-button" to="/train">{t('Build a plan')}</Link></>}
        <div className="week-progress" aria-label={t('{done}/{target} sessions', { done: report.sessions, target: p.weeklyTarget })}>
          {Array.from({ length: p.weeklyTarget }, (_, i) => <i key={i} className={i < report.sessions ? 'on' : ''} />)}
          <small>{t('{done}/{target} this week', { done: report.sessions, target: p.weeklyTarget })}</small>
        </div>
      </div>

      <div className="panel calorie-card">
        <div className="calorie-main">
          <div>
            <span className="calorie-label">{left >= 0 ? t('Calories left') : t('Over target')}</span>
            <strong className={`calorie-left${left < 0 ? ' over' : ''}`}>{Math.abs(left).toLocaleString()}</strong>
            <div className="calorie-sub">
              <span>{t('Eaten')} <b>{eaten.kcal.toLocaleString()}</b></span>
              <span>{t('Target')} <b>{targets.kcal.toLocaleString()}</b></span>
              {burned > 0 && <span>{t('Workout')} <b>−{burned}</b></span>}
            </div>
            <DayTypeChip trainingDay={targets.trainingDay} cycleKcal={targets.cycleKcal} />
          </div>
          <Ring value={eaten.kcal} max={targets.kcal} label="kcal" size={112} sub={`${Math.round((eaten.kcal / targets.kcal) * 100)}%`} />
        </div>
        <div className="macro-row">
          {macro('Protein', eaten.protein, targets.protein, '#3b82f6')}
          {macro('Carbs', eaten.carbs, targets.carbs, '#f59e0b')}
          {macro('Fat', eaten.fat, targets.fat, '#ec4899')}
        </div>
        <div className="calorie-actions">
          <button className="primary-button" onClick={() => navigate('/nutrition', { state: { add: 'photo' } })}><Camera size={17} />{t('Snap a meal')}</button>
          <Link className="secondary-button" to="/nutrition"><Plus size={17} />{t('Log food')}</Link>
          <button className="water-chip" onClick={() => update((s) => ({ ...s, water: [...s.water, { id: uid(), date: todayKey, ml: 250 }] }))} aria-label={t('+250 ml water')}>
            <Droplets size={16} />{(water / 1000).toFixed(water % 1000 ? 2 : 1)} / {(state.preferences.waterTargetMl / 1000).toFixed(1)} L <Plus size={14} />
          </button>
        </div>
      </div>

      {(state.logs.length > 0 || state.checkins.length > 0 || (state.healthDaily ?? []).length > 0) && <ReadinessCard compact />}

      <details className="daily-adjust panel"><summary>{t('Your three actions today')} · {t('Adjust')}</summary><DailyActions /></details>
      {showChecklist && (
        <div className="panel checklist">
          <div className="checklist-head">
            <h2>{t('Get started')}</h2>
            <span>{checklist.filter((c) => c.done).length}/{checklist.length}</span>
            <button className="icon-button" aria-label={t('Hide')} onClick={() => update((s) => ({ ...s, preferences: { ...s.preferences, checklistDismissed: true } }))}><X size={16} /></button>
          </div>
          <ul>{checklist.map((c) => (
            <li key={c.label} className={c.done ? 'done' : ''}>
              {c.done ? <CheckCircle2 size={18} /> : <Circle size={18} />}
              {c.done ? <span>{t(c.label)}</span> : c.to ? <Link to={c.to}>{t(c.label)}</Link> : <button className="link-button inline" onClick={c.action}>{t(c.label)}</button>}
            </li>
          ))}</ul>
        </div>
      )}

      <div className="dash-grid">
        <div className="panel coach-card">
          <div className="coach-card-head"><Lightbulb size={18} /><h2>{t('Coach says')}</h2><Link to="/review">{t('Weekly review')}</Link></div>
          {hasInsights ? <InsightList limit={3} onWeigh={() => setWeighing(true)} /> : <ul className="insights">{report.insights.slice(0, 2).map((i) => <li key={i.text}>{tm(i)}</li>)}</ul>}
        </div>

        <div className="panel weight-goal">
          <div className="weight-goal-head">
            <div>
              <span>{t('Weight')}</span>
              <strong>{fmtWeight(p.weightKg, p.unit)}</strong>
              {report.trend && <small className={report.trend.kgPerWeek < 0 === (p.goal === 'Lose fat') ? 'good' : ''}>{t('{v}/wk', { v: fmtWeightDelta(report.trend.kgPerWeek, p.unit) })}</small>}
            </div>
            {recentWeights.length >= 2 && <Sparkline values={recentWeights.map((w) => w.weightKg)} />}
            <button className="secondary-button small" onClick={() => setWeighing(!weighing)}><Scale size={15} />{t('Log')}</button>
          </div>
          {weighing && (
            <form className="weight-inline" onSubmit={logWeight}>
              <input autoFocus aria-label={t('Weight ({u})', { u: wUnit(p.unit) })} type="number" inputMode="decimal" step=".1" value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
              <span>{wUnit(p.unit)}</span>
              <button className="primary-button small">{t('Save')}</button>
            </form>
          )}
          {p.targetWeightKg ? <>
            <i className="goal-track"><b style={{ width: `${goalProgress ?? 0}%` }} /></i>
            <div className="goal-line"><span>{fmtWeight(startWeight, p.unit)}</span><span>{goalProgress !== undefined ? t('{n}% of the way', { n: goalProgress }) : ''}</span><span>{fmtWeight(p.targetWeightKg, p.unit)}</span></div>
            {report.eta && 'weeks' in report.eta && report.eta.weeks !== undefined && <p className="muted small-text">{t("At your current trend you'll reach it around {date}.", { date: shortDate(report.eta.date) })}</p>}
          </> : <p className="muted small-text"><Link to="/profile">{t('Set a target weight')}</Link></p>}
          {steps !== undefined && <p className="steps-line"><Footprints size={15} />{t('{n} steps today', { n: steps.toLocaleString() })}</p>}
        </div>
      </div>

      {!isPro && billing?.enabled && (
        <Link to="/pro" className="pro-banner">
          <Sparkles size={20} />
          <span><strong>{account?.plan?.trialAvailable === false ? t('Go Pro') : t('Try Pro free for {n} days', { n: billing.trialDays })}</strong><small>{t('Snap meals, unlimited AI coach, smart targets.')}</small></span>
          <b>›</b>
        </Link>
      )}
    </section>
  )
}

function Sparkline({ values }: { values: number[] }) {
  const w = 96, h = 32
  const min = Math.min(...values), max = Math.max(...values)
  const span = Math.max(0.5, max - min)
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - min) / span) * (h - 6)).toFixed(1)}`).join(' ')
  return <svg className="sparkline" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true"><polyline points={pts} /></svg>
}
