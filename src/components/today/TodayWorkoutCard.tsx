import { CheckCircle2, Dumbbell, Flame, Play, Timer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../i18n'
import { useStore } from '../../storeContext'
import { estimateCalories } from '../../lib/training'
import { muscleLabels, musclesFor, type Muscle } from '../../lib/muscles'
import type { Readiness } from '../../lib/coach'
import type { Workout, WorkoutLog } from '../../types'

type TodayWorkoutCardProps = {
  workout?: Workout
  label: string
  doneLog?: WorkoutLog
  ready?: Readiness
  isToday: boolean
}

export function TodayWorkoutCard({ workout, label, doneLog, ready, isToday }: TodayWorkoutCardProps) {
  const { state } = useStore()
  const { t, tc, lang } = useI18n()
  const zh = lang === 'zh'
  const p = state.profile

  if (!workout) {
    return (
      <section className="panel dt-empty-card" aria-labelledby="dt-empty-title">
        <span className="dt-empty-icon"><Dumbbell size={22} /></span>
        <h2 id="dt-empty-title">{t('No plan yet')}</h2>
        <p>{t('Answer a few questions and we will build a week that fits your schedule.')}</p>
        <Link className="primary-button dt-start-button" to="/train">{t('Build a plan')}</Link>
      </section>
    )
  }

  const done = Boolean(doneLog)
  const exercises = workout.exercises.length
  const kcal = estimateCalories(workout.kind ?? 'strength', workout.duration, p.weightKg)
  const muscles: Muscle[] = []
  for (const e of workout.exercises) {
    for (const m of musclesFor(e.id)) if (!muscles.includes(m)) muscles.push(m)
  }
  const shown = muscles.slice(0, 5)
  const extra = muscles.length - shown.length
  const muscleLabel = (m: Muscle) => muscleLabels[m][zh ? 1 : 0]

  return (
    <section className={`panel dt-workout-card${done ? ' is-done' : ''}`} aria-labelledby="dt-workout-title">
      <div className="dt-workout-top">
        <span className="dt-pill">{done ? t('Done') : label}</span>
        {isToday && !done && <span className="dt-today-pill">{t('Today')}</span>}
      </div>
      <div className="dt-workout-heading">
        {done && <span className="dt-done-mark" aria-hidden="true"><CheckCircle2 size={28} /></span>}
        <h2 id="dt-workout-title">{tc(workout.title)}</h2>
      </div>
      <ul className="dt-workout-meta">
        <li><Dumbbell size={16} aria-hidden="true" />{t('{n} exercises', { n: exercises })}</li>
        <li><Timer size={16} aria-hidden="true" />{t('{n} min', { n: workout.duration })}</li>
        <li><Flame size={16} aria-hidden="true" />{t('~{n} kcal', { n: kcal })}</li>
      </ul>
      {muscles.length > 0 && (
        <div className="dt-muscle-chips" role="group" aria-label={t('Target muscles')}>
          {shown.map((m) => <span key={m} className="dt-muscle-chip">{muscleLabel(m)}</span>)}
          {extra > 0 && <span className="dt-muscle-chip dt-muscle-chip--more">{t('+{n} more', { n: extra })}</span>}
        </div>
      )}
      {!done && isToday && ready && ready.level !== 'green' && (
        <p className="dt-workout-hint">
          {t(ready.level === 'red' ? 'Recovery is low: the lighter version is suggested.' : 'Recovery is so-so: keep 1–2 reps in reserve.')}
        </p>
      )}
      <div className="dt-workout-cta">
        {done && doneLog ? (
          <Link className="secondary-button dt-start-button dt-done-button" to={`/summary/${doneLog.id}`}>
            <CheckCircle2 size={18} aria-hidden="true" />{t('View summary')}
          </Link>
        ) : (
          <Link className="primary-button dt-start-button" to={`/train/${workout.id}`}>
            <Play size={18} fill="currentColor" aria-hidden="true" />{t('Start workout')}
          </Link>
        )}
      </div>
    </section>
  )
}
