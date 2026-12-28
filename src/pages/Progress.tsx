import { Measurements } from '../components/Measurements'
import { BodyComparison } from '../components/BodyComparison'
import { MuscleMap } from '../components/MuscleMap'
import { GoalCards } from '../components/GoalCards'
import { Glp1Card } from '../components/Glp1Card'
import { WeightChart } from '../components/progress/WeightChart'
import { WeeklyWorkouts } from '../components/progress/WeeklyWorkouts'
import { CalorieAdherence } from '../components/progress/CalorieAdherence'
import { StreakCard } from '../components/progress/StreakCard'
import { PersonalRecordsCard } from '../components/progress/PersonalRecordsCard'
import { useMemo, useState } from 'react'
import { ChevronDown, Dumbbell, Flame, Scale, Timer, Trash2 } from 'lucide-react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { Empty, PageHeader, SectionTitle, Stat } from '../components/ui'
import { weightTrend } from '../lib/progress'
import { sessionVolume } from '../lib/training'
import { fmtWeightDelta, toDisplayWeight, wUnit } from '../lib/units'
import '../progress-visual.css'

export default function Progress() {
  const { state, update } = useStore()
  const { t, tc, exName, locale } = useI18n()
  const [open, setOpen] = useState<string>()
  const unit = state.profile.unit
  const names = useMemo(() => new Map(state.workouts.flatMap((w) => w.exercises.map((e) => [e.id, exName(e.id, e.name)] as const))), [state.workouts, exName])
  const trend = weightTrend(state.weightHistory)
  const first = state.weightHistory[0]?.weightKg ?? state.profile.weightKg
  const totals = useMemo(() => ({ cal: state.logs.reduce((s, l) => s + l.calories, 0), min: state.logs.reduce((s, l) => s + l.duration, 0) }), [state.logs])

  const removeLog = (id: string) => { if (confirm(t('Delete this workout from your history?'))) update((s) => ({ ...s, logs: s.logs.filter((l) => l.id !== id), deleted: [...s.deleted, id] }), t('Workout removed')) }

  return (
    <section className="pv-page">
      <PageHeader eyebrow={t('Analytics')} title={t('Your progress')} subtitle={t('Consistency, strength and body-weight trends over time.')} />

      <WeightChart />
      {state.preferences.glp1Enabled && <Glp1Card />}

      <div className="stats-grid pv-stats">
        <Stat icon={<Dumbbell />} label={t('Total sessions')} value={String(state.logs.length)} />
        <Stat icon={<Timer />} label={t('Training minutes')} value={totals.min.toLocaleString()} />
        <Stat icon={<Flame />} label={t('Workout kcal')} value={totals.cal.toLocaleString()} />
        <Stat icon={<Scale />} label={t('Weight change')} value={fmtWeightDelta(state.profile.weightKg - first, unit)} hint={trend ? t('{v} per week', { v: fmtWeightDelta(trend.kgPerWeek, unit) }) : undefined} />
      </div>

      <div className="pv-secondary-grid">
        <WeeklyWorkouts />
        <CalorieAdherence />
        <StreakCard />
        <PersonalRecordsCard />
      </div>

      <GoalCards />
      <MuscleMap />

      <div className="pv-two-col">
        <Measurements />
        <BodyComparison />
      </div>

      <div className="panel pv-history-panel">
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
