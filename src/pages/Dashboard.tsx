import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Apple, CheckCircle2, Flame, Footprints, Lightbulb, MailWarning, Play, Plus, Scale, Target, Timer, Zap } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { MacroBar, PageHeader, Ring, SectionTitle, Stat } from '../components/ui'
import { estimateCalories, nextWorkout, WEEKDAYS } from '../lib/training'
import { dailyTargets, dayTotals } from '../lib/nutrition'
import { streak, weeklyReport } from '../lib/progress'
import { shortDate, today } from '../lib/dates'
import { track } from '../lib/telemetry'
import { fmtWeight, fmtWeightDelta, fromDisplayWeight, toDisplayWeight, wUnit } from '../lib/units'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning, {name}' : h < 18 ? 'Good afternoon, {name}' : 'Good evening, {name}'
}

export default function Dashboard() {
  const { state, update, account } = useStore()
  const { t, tm, tc, locale } = useI18n()
  const p = state.profile
  const next = nextWorkout(state.workouts, state.logs)
  const report = useMemo(() => weeklyReport(state), [state])
  const targets = dailyTargets(p)
  const eaten = dayTotals(state.foodLog, today())
  const days = streak(state)
  const water = state.water.filter((w) => w.date === today()).reduce((s, w) => s + w.ml, 0)
  const steps = state.healthSteps?.find((s) => s.date === today())?.steps
  const completion = Math.min(100, Math.round((report.sessions / p.weeklyTarget) * 100))
  const loggedToday = state.weightHistory.some((w) => w.date === today())
  const [weight, setWeight] = useState(toDisplayWeight(p.weightKg, p.unit))
  const active = state.activeSession && state.workouts.find((w) => w.id === state.activeSession?.workoutId)
  const isToday = next?.day === WEEKDAYS[new Date().getDay()]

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
      weightHistory: [...s.weightHistory.filter((w) => w.date !== today()), { id: uid(), date: today(), weightKg: kg }].sort((a, b) => a.date.localeCompare(b.date)),
    }), t('Weight logged'))
    track('weight_logged')
  }

  const applyAdjustment = () => {
    if (!report.adjustment) return
    const delta = report.adjustment.kcal
    update((s) => ({ ...s, profile: { ...s.profile, calorieAdjustment: s.profile.calorieAdjustment + delta } }), t(delta > 0 ? 'Daily target raised by {n} kcal' : 'Daily target lowered by {n} kcal', { n: Math.abs(delta) }))
  }

  return (
    <section>
      <PageHeader eyebrow={new Date().toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric' })} title={t(greeting(), { name: p.name })} subtitle={days > 1 ? t('{n}-day streak. Keep it going.', { n: days }) : t('Small, consistent wins compound.')} />

      {account && account.mail && !account.verified && (
        <Link to="/profile" className="notice-banner"><MailWarning size={18} /><span><strong>{t('Confirm your email')}</strong><small>{t('Check your inbox to unlock the AI coach and account recovery.')}</small></span></Link>
      )}
      {active && (
        <Link to={`/train/${active.id}`} className="resume-banner"><Play size={18} fill="currentColor" /><span><strong>{t('Workout in progress')}</strong><small>{t('{title} — tap to resume', { title: tc(active.title) })}</small></span></Link>
      )}

      <div className="hero-card">
        <div>
          <span className="pill">{isToday ? t("Today's workout") : t('Up next')}</span>
          {next ? <>
            <h2>{tc(next.title)}</h2>
            <p>{tc(next.description)}</p>
            <div className="hero-meta"><span><Timer /> {t('{n} min', { n: next.duration })}</span><span><Flame /> ~{estimateCalories(next.kind ?? 'strength', next.duration, p.weightKg)} kcal</span><span>{t('{n} exercises', { n: next.exercises.length })}</span></div>
            <Link className="primary-button" to={`/train/${next.id}`}><Play size={17} fill="currentColor" />{t('Start workout')}</Link>
          </> : <><h2>{t('No plan yet')}</h2><Link className="primary-button" to="/train">{t('Build a plan')}</Link></>}
        </div>
        <div className="progress-ring" style={{ '--progress': `${completion * 3.6}deg` } as React.CSSProperties}><div><strong>{report.sessions}/{p.weeklyTarget}</strong><span>{t('this week')}</span></div></div>
      </div>

      <div className="dash-grid">
        <div className="panel">
          <SectionTitle title={t("Today's nutrition")} subtitle={t('{n} kcal left', { n: Math.max(0, targets.kcal - eaten.kcal).toLocaleString() })} action={<Link to="/nutrition" className="secondary-button small"><Plus size={16} />{t('Log food')}</Link>} />
          <div className="nutrition-summary">
            <Ring value={eaten.kcal} max={targets.kcal} label="kcal" />
            <div className="macro-stack">
              <MacroBar label={t('Protein')} value={eaten.protein} target={targets.protein} color="#3b82f6" />
              <MacroBar label={t('Carbs')} value={eaten.carbs} target={targets.carbs} color="#f59e0b" />
              <MacroBar label={t('Fat')} value={eaten.fat} target={targets.fat} color="#ec4899" />
              <MacroBar label={t('Water')} value={water / 1000} target={state.preferences.waterTargetMl / 1000} unit="L" color="#06b6d4" />
            </div>
          </div>
        </div>

        <div className="panel">
          <SectionTitle title={t('This week')} subtitle={t('Week of {date}', { date: shortDate(report.weekStart) })} action={<Link to="/coach">{t('Ask coach')}</Link>} />
          <ul className="insights">
            {report.insights.map((i) => <li key={i.text}><Lightbulb size={16} />{tm(i)}</li>)}
          </ul>
          {report.adjustment && (
            <div className="adjust-card">
              <Zap size={18} />
              <div><strong>{t('Suggested: {n} kcal/day', { n: `${report.adjustment.kcal > 0 ? '+' : ''}${report.adjustment.kcal}` })}</strong><small>{tm(report.adjustment.reason)}</small></div>
              <button className="secondary-button small" onClick={applyAdjustment}>{t('Apply')}</button>
            </div>
          )}
        </div>
      </div>

      <div className="stats-grid">
        <Stat icon={<CheckCircle2 />} label={t('Sessions')} value={`${report.sessions}/${p.weeklyTarget}`} />
        {steps !== undefined
          ? <Stat icon={<Footprints />} label={t('Steps today')} value={steps.toLocaleString()} />
          : <Stat icon={<Timer />} label={t('Minutes')} value={String(report.minutes)} />}
        <Stat icon={<Apple />} label={t('Avg intake')} value={report.avgKcal ? `${report.avgKcal.toLocaleString()}` : '—'} hint={t('target {n}', { n: report.kcalTarget.toLocaleString() })} />
        <Stat icon={<Target />} label={t('Weight trend')} value={report.trend ? t('{v}/wk', { v: fmtWeightDelta(report.trend.kgPerWeek, p.unit) }) : '—'} hint={report.trend ? undefined : t('log 3+ weigh-ins')} />
      </div>

      <div className="dash-grid">
        <form className="panel weight-card" onSubmit={logWeight}>
          <Scale />
          <h2>{loggedToday ? t('Weight logged today') : t("Log today's weight")}</h2>
          <p>{t('Weigh in at the same time of day. The trend matters more than any single reading.')}</p>
          <div className="weight-input"><input aria-label={t('Weight ({u})', { u: wUnit(p.unit) })} type="number" inputMode="decimal" step=".1" value={weight} onChange={(e) => setWeight(Number(e.target.value))} /><span>{wUnit(p.unit)}</span></div>
          <button className="primary-button" type="submit"><Plus />{loggedToday ? t('Update') : t('Save')}</button>
        </form>
        <div className="panel goal-card">
          <SectionTitle title={t('Goal')} subtitle={t(p.goal)} action={<Link to="/profile">{t('Edit')}</Link>} />
          {p.targetWeightKg ? <>
            <div className="goal-line"><span>{fmtWeight(startWeight, p.unit)}</span><span>{fmtWeight(p.targetWeightKg, p.unit)}</span></div>
            <i className="goal-track"><b style={{ width: `${goalProgress ?? 0}%` }} /></i>
            <p>{t('Now {w}', { w: fmtWeight(p.weightKg, p.unit) })}{goalProgress !== undefined ? ` · ${t('{n}% of the way', { n: goalProgress })}` : ''}</p>
            {report.eta && 'weeks' in report.eta && report.eta.weeks !== undefined && <p className="muted">{t("At your current trend you'll reach it around {date}.", { date: shortDate(report.eta.date) })}</p>}
            {report.eta && 'reached' in report.eta && report.eta.reached && <p className="muted">{t('Target reached. Set a new one in your profile.')}</p>}
          </> : <p className="muted">{t('Add a target weight and date in your profile to see your projected finish date.')}</p>}
        </div>
      </div>
    </section>
  )
}
