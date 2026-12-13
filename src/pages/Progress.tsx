import { Measurements } from '../components/Measurements'
import { BodyComparison } from '../components/BodyComparison'
import { MuscleMap } from '../components/MuscleMap'
import { GoalCards } from '../components/GoalCards'
import { useMemo, useState } from 'react'
import { Award, ChevronDown, Dumbbell, Flame, Scale, Timer, Trash2 } from 'lucide-react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { Bars, Empty, LineChart, PageHeader, SectionTitle, Stat } from '../components/ui'
import { movingAverage, weeklySessions, weightTrend } from '../lib/progress'
import { personalRecords, sessionVolume } from '../lib/training'
import { dailyTargets, dayTotals } from '../lib/nutrition'
import { addDays, parseLocal, shortDate, today } from '../lib/dates'
import { fmtWeight, fmtWeightDelta, toDisplayWeight, wUnit } from '../lib/units'

export default function Progress() {
  const { state, update } = useStore()
  const { t, tc, exName, locale } = useI18n()
  const [open, setOpen] = useState<string>()
  const [range, setRange] = useState(90)
  const unit = state.profile.unit
  const names = useMemo(() => new Map(state.workouts.flatMap((w) => w.exercises.map((e) => [e.id, exName(e.id, e.name)] as const))), [state.workouts, exName])
  const weights = state.weightHistory.filter((w) => w.date >= addDays(today(), -range))
  const ma = movingAverage(weights)
  const trend = weightTrend(state.weightHistory)
  const first = state.weightHistory[0]?.weightKg ?? state.profile.weightKg
  const weeks = weeklySessions(state, 8)
  const prs = personalRecords(state.logs, state.workouts).slice(0, 6)
  const totals = useMemo(() => ({ cal: state.logs.reduce((s, l) => s + l.calories, 0), min: state.logs.reduce((s, l) => s + l.duration, 0) }), [state.logs])
  const target = dailyTargets(state.profile).kcal
  const intake = Array.from({ length: 14 }, (_, i) => addDays(today(), i - 13)).map((d) => ({ label: String(parseLocal(d).getDate()), value: dayTotals(state.foodLog, d).kcal, highlight: d === today() }))

  const removeLog = (id: string) => { if (confirm(t('Delete this workout from your history?'))) update((s) => ({ ...s, logs: s.logs.filter((l) => l.id !== id), deleted: [...s.deleted, id] }), t('Workout removed')) }
  const removeWeight = (id: string) => update((s) => {
    const weightHistory = s.weightHistory.filter((w) => w.id !== id)
    const latest = weightHistory[weightHistory.length - 1]
    return { ...s, weightHistory, deleted: [...s.deleted, id], profile: latest ? { ...s.profile, weightKg: latest.weightKg } : s.profile }
  }, t('Weigh-in removed'))

  return (
    <section>
      <PageHeader eyebrow={t('Analytics')} title={t('Your progress')} subtitle={t('Consistency, strength and body-weight trends over time.')} />

      <div className="stats-grid">
        <Stat icon={<Dumbbell />} label={t('Total sessions')} value={String(state.logs.length)} />
        <Stat icon={<Timer />} label={t('Training minutes')} value={totals.min.toLocaleString()} />
        <Stat icon={<Flame />} label={t('Workout kcal')} value={totals.cal.toLocaleString()} />
        <Stat icon={<Scale />} label={t('Weight change')} value={fmtWeightDelta(state.profile.weightKg - first, unit)} hint={trend ? t('{v} per week', { v: fmtWeightDelta(trend.kgPerWeek, unit) }) : undefined} />
      </div>

      <div className="panel">
        <SectionTitle title={t('Body weight')} subtitle={t('Dots are weigh-ins; the line is the 7-day average.')} action={<select aria-label={t('Range')} value={range} onChange={(e) => setRange(Number(e.target.value))}><option value={30}>{t('30 days')}</option><option value={90}>{t('90 days')}</option><option value={365}>{t('1 year')}</option><option value={3650}>{t('All')}</option></select>} />
        {weights.length >= 2
          ? <LineChart points={weights.map((w) => ({ x: shortDate(w.date), y: toDisplayWeight(w.weightKg, unit) }))} smooth={ma.map((m) => toDisplayWeight(m.avg, unit))} format={(v) => v.toFixed(1)} />
          : <Empty title={t('Not enough weigh-ins')} text={t('Log your weight on the Today screen. Two or more entries show a trend.')} />}
        {weights.length > 0 && <details className="weigh-list"><summary>{t('All weigh-ins ({n})', { n: weights.length })}</summary>
          <ul>{[...weights].reverse().map((w) => <li key={w.id}><span>{shortDate(w.date)}</span><strong>{fmtWeight(w.weightKg, unit)}{w.source === 'health' ? <small className="src-tag">{t('Health')}</small> : null}</strong><button className="icon-button danger" aria-label={t('Delete weigh-in {date}', { date: w.date })} onClick={() => removeWeight(w.id)}><Trash2 /></button></li>)}</ul>
        </details>}
      </div>

      <GoalCards />
      <MuscleMap />
      <Measurements />
      <BodyComparison />
      <div className="progress-layout">
        <div className="panel">
          <SectionTitle title={t('Sessions per week')} subtitle={t('Target {n}', { n: state.profile.weeklyTarget })} />
          <Bars data={weeks.map((w, i) => ({ label: shortDate(w.weekStart), value: w.sessions, highlight: i === weeks.length - 1 }))} />
        </div>
        <div className="panel">
          <SectionTitle title={t('Calories, last 14 days')} subtitle={t('Target {n} kcal', { n: target.toLocaleString() })} />
          {state.foodLog.length ? <Bars data={intake} format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))} /> : <Empty title={t('No food logged')} text={t('Log meals on the Food tab to see intake here.')} />}
        </div>
      </div>

      <div className="panel">
        <SectionTitle title={t('Strength records')} subtitle={t('Best estimated one-rep max (Epley) per exercise')} />
        {prs.length ? <div className="pr-grid">{prs.map((r) => <div key={r.exerciseId} className="pr-card"><Award size={18} /><strong>{exName(r.exerciseId, r.name)}</strong><span>{toDisplayWeight(r.weightKg, unit)} {wUnit(unit)} × {r.reps}</span><small>e1RM {toDisplayWeight(r.e1rm, unit).toFixed(0)} {wUnit(unit)} · {shortDate(r.date)}</small></div>)}</div>
          : <Empty title={t('No records yet')} text={t('Log weights and reps during a workout to track strength.')} />}
      </div>

      <div className="panel">
        <SectionTitle title={t('Workout history')} subtitle={t('{n} completed sessions', { n: state.logs.length })} />
        {state.logs.length ? <div className="history-list">
          {state.logs.map((l) => {
            const vol = sessionVolume(l)
            const isOpen = open === l.id
            return (
              <div key={l.id} className="history-item">
                <button className="history-main" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? undefined : l.id)}>
                  <span><strong>{tc(l.title)}</strong><small>{new Date(l.completedAt).toLocaleString(locale, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small></span>
                  <span>{t('{n} min', { n: l.duration })} · {l.calories} kcal{vol ? ` · ${t('volume {v}', { v: `${Math.round(toDisplayWeight(vol, unit)).toLocaleString()} ${wUnit(unit)}` })}` : ''}</span>
                  <ChevronDown className={isOpen ? 'rot' : ''} />
                </button>
                {isOpen && <div className="history-detail">
                  {l.sets?.length ? <ul>{Object.entries(groupBy(l.sets, (s) => s.exerciseId)).map(([id, sets]) => <li key={id}><strong>{names.get(id) ?? id}</strong><span>{sets.map((s) => (s.weightKg ? `${toDisplayWeight(s.weightKg, unit)}×${s.reps ?? '?'}` : `${s.reps ?? '✓'}`)).join(', ')}</span></li>)}</ul> : <p className="muted">{t('{n} exercises completed.', { n: l.completedExerciseIds.length })}</p>}
                  {l.notes && <p className="muted">“{l.notes}”</p>}
                  <button className="secondary-button danger small" onClick={() => removeLog(l.id)}><Trash2 size={15} />{t('Delete')}</button>
                </div>}
              </div>
            )
          })}
        </div> : <Empty title={t('Your history is empty')} text={t('Finished workouts appear here.')} />}
      </div>
    </section>
  )
}

function groupBy<T>(items: T[], key: (t: T) => string) {
  return items.reduce<Record<string, T[]>>((acc, item) => { (acc[key(item)] ??= []).push(item); return acc }, {})
}
