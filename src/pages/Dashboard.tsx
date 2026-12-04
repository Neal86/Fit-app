import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Apple, CheckCircle2, Flame, Lightbulb, Play, Plus, Scale, Target, Timer, Zap } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { MacroBar, PageHeader, Ring, SectionTitle, Stat } from '../components/ui'
import { estimateCalories, nextWorkout } from '../lib/training'
import { dailyTargets, dayTotals } from '../lib/nutrition'
import { streak, weeklyReport } from '../lib/progress'
import { shortDate, today } from '../lib/dates'
import { fmtWeight, fmtWeightDelta, fromDisplayWeight, toDisplayWeight, wUnit } from '../lib/units'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function Dashboard() {
  const { state, update } = useStore()
  const p = state.profile
  const next = nextWorkout(state.workouts, state.logs)
  const report = useMemo(() => weeklyReport(state), [state])
  const targets = dailyTargets(p)
  const eaten = dayTotals(state.foodLog, today())
  const days = streak(state)
  const water = state.water.filter((w) => w.date === today()).reduce((s, w) => s + w.ml, 0)
  const completion = Math.min(100, Math.round((report.sessions / p.weeklyTarget) * 100))
  const loggedToday = state.weightHistory.some((w) => w.date === today())
  const [weight, setWeight] = useState(toDisplayWeight(p.weightKg, p.unit))
  const active = state.activeSession && state.workouts.find((w) => w.id === state.activeSession?.workoutId)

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
    }), 'Weight logged')
  }

  const applyAdjustment = () => {
    if (!report.adjustment) return
    const delta = report.adjustment.kcal
    update((s) => ({ ...s, profile: { ...s.profile, calorieAdjustment: s.profile.calorieAdjustment + delta } }), `Daily target ${delta > 0 ? 'raised' : 'lowered'} by ${Math.abs(delta)} kcal`)
  }

  return (
    <section>
      <PageHeader eyebrow={new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} title={`${greeting()}, ${p.name}`} subtitle={days > 1 ? `${days}-day streak. Keep it going.` : 'Small, consistent wins compound.'} />

      {active && (
        <Link to={`/train/${active.id}`} className="resume-banner"><Play size={18} fill="currentColor" /><span><strong>Workout in progress</strong><small>{active.title} — tap to resume</small></span></Link>
      )}

      <div className="hero-card">
        <div>
          <span className="pill">{next && next.day === new Date().toLocaleDateString('en-US', { weekday: 'long' }) ? "Today's workout" : 'Up next'}</span>
          {next ? <>
            <h2>{next.title}</h2>
            <p>{next.description}</p>
            <div className="hero-meta"><span><Timer /> {next.duration} min</span><span><Flame /> ~{estimateCalories(next.kind ?? 'strength', next.duration, p.weightKg)} kcal</span><span>{next.exercises.length} exercises</span></div>
            <Link className="primary-button" to={`/train/${next.id}`}><Play size={17} fill="currentColor" />Start workout</Link>
          </> : <><h2>No plan yet</h2><Link className="primary-button" to="/train">Build a plan</Link></>}
        </div>
        <div className="progress-ring" style={{ '--progress': `${completion * 3.6}deg` } as React.CSSProperties}><div><strong>{report.sessions}/{p.weeklyTarget}</strong><span>this week</span></div></div>
      </div>

      <div className="dash-grid">
        <div className="panel">
          <SectionTitle title="Today's nutrition" subtitle={`${Math.max(0, targets.kcal - eaten.kcal).toLocaleString()} kcal left`} action={<Link to="/nutrition" className="secondary-button small"><Plus size={16} />Log food</Link>} />
          <div className="nutrition-summary">
            <Ring value={eaten.kcal} max={targets.kcal} label="kcal" />
            <div className="macro-stack">
              <MacroBar label="Protein" value={eaten.protein} target={targets.protein} color="#3b82f6" />
              <MacroBar label="Carbs" value={eaten.carbs} target={targets.carbs} color="#f59e0b" />
              <MacroBar label="Fat" value={eaten.fat} target={targets.fat} color="#ec4899" />
              <MacroBar label="Water" value={water / 1000} target={state.preferences.waterTargetMl / 1000} unit="L" color="#06b6d4" />
            </div>
          </div>
        </div>

        <div className="panel">
          <SectionTitle title="This week" subtitle={`Week of ${shortDate(report.weekStart)}`} action={<Link to="/coach">Ask coach</Link>} />
          <ul className="insights">
            {report.insights.map((i) => <li key={i}><Lightbulb size={16} />{i}</li>)}
          </ul>
          {report.adjustment && (
            <div className="adjust-card">
              <Zap size={18} />
              <div><strong>Suggested: {report.adjustment.kcal > 0 ? '+' : ''}{report.adjustment.kcal} kcal/day</strong><small>{report.adjustment.reason}</small></div>
              <button className="secondary-button small" onClick={applyAdjustment}>Apply</button>
            </div>
          )}
        </div>
      </div>

      <div className="stats-grid">
        <Stat icon={<CheckCircle2 />} label="Sessions" value={`${report.sessions}/${p.weeklyTarget}`} />
        <Stat icon={<Timer />} label="Minutes" value={String(report.minutes)} />
        <Stat icon={<Apple />} label="Avg intake" value={report.avgKcal ? `${report.avgKcal.toLocaleString()}` : '—'} hint={`target ${report.kcalTarget.toLocaleString()}`} />
        <Stat icon={<Target />} label="Weight trend" value={report.trend ? `${fmtWeightDelta(report.trend.kgPerWeek, p.unit)}/wk` : '—'} hint={report.trend ? undefined : 'log 3+ weigh-ins'} />
      </div>

      <div className="dash-grid">
        <form className="panel weight-card" onSubmit={logWeight}>
          <Scale />
          <h2>{loggedToday ? 'Weight logged today' : "Log today's weight"}</h2>
          <p>Weigh in at the same time of day. The trend matters more than any single reading.</p>
          <div className="weight-input"><input aria-label={`Weight in ${wUnit(p.unit)}`} type="number" inputMode="decimal" step=".1" value={weight} onChange={(e) => setWeight(Number(e.target.value))} /><span>{wUnit(p.unit)}</span></div>
          <button className="primary-button" type="submit"><Plus />{loggedToday ? 'Update' : 'Save'}</button>
        </form>
        <div className="panel goal-card">
          <SectionTitle title="Goal" subtitle={p.goal} action={<Link to="/profile">Edit</Link>} />
          {p.targetWeightKg ? <>
            <div className="goal-line"><span>{fmtWeight(startWeight, p.unit)}</span><span>{fmtWeight(p.targetWeightKg, p.unit)}</span></div>
            <i className="goal-track"><b style={{ width: `${goalProgress ?? 0}%` }} /></i>
            <p>Now {fmtWeight(p.weightKg, p.unit)}{goalProgress !== undefined ? ` · ${goalProgress}% of the way` : ''}</p>
            {report.eta && 'weeks' in report.eta && report.eta.weeks !== undefined && <p className="muted">At your current trend you'll reach it around <strong>{shortDate(report.eta.date)}</strong>.</p>}
            {report.eta && 'reached' in report.eta && report.eta.reached && <p className="muted">Target reached. Set a new one in your profile.</p>}
          </> : <p className="muted">Add a target weight and date in your profile to see your projected finish date.</p>}
        </div>
      </div>
    </section>
  )
}
