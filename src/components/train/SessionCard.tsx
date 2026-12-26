import { Check, CheckCircle2, Dumbbell, Flame, Info, Pencil, Play, Repeat2, Timer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../i18n'
import { useStore } from '../../storeContext'
import { estimateCalories } from '../../lib/training'
import { muscleLabels, musclesFor } from '../../lib/muscles'
import { toDisplayWeight, wUnit } from '../../lib/units'
import type { Exercise, Workout, WorkoutLog } from '../../types'
import { CompactMuscleMap } from '../MuscleMap'
import { ExerciseThumb } from '../exercise/ExerciseThumb'
import { lastPerformance } from './freshness'

export function SessionCard({
  workout,
  log,
  onEdit,
  onSwap,
  onGuide,
}: {
  workout: Workout
  log?: WorkoutLog
  onEdit: (w: Workout) => void
  onSwap: (w: Workout, e: Exercise) => void
  onGuide: (e: Exercise) => void
}) {
  const { state } = useStore()
  const { t, tc, exName, lang } = useI18n()
  const zh = lang === 'zh'
  const unit = state.profile.unit
  const done = Boolean(log)
  const kcal = estimateCalories(workout.kind ?? 'strength', workout.duration, state.profile.weightKg)
  const kindLabel = workout.kind === 'conditioning' ? t('Conditioning') : workout.kind === 'mobility' ? t('Recovery') : null

  const lastLabel = (exercise: Exercise) => {
    const perf = lastPerformance(state.logs, exercise.id)
    if (!perf) return t('No history yet')
    if (perf.weightKg !== undefined) {
      const weight = `${toDisplayWeight(perf.weightKg, unit)} ${wUnit(unit)}`
      return t('Last: {v}', { v: perf.reps !== undefined ? `${weight} × ${perf.reps}` : weight })
    }
    if (perf.reps !== undefined) return t('Last: {v}', { v: t('{n} reps', { n: perf.reps }) })
    return t('Last: {v}', { v: t('{n} sets', { n: perf.sets ?? 0 }) })
  }

  return (
    <article className={`dt-session-card${done ? ' is-done' : ''}`}>
      <div className="dt-session-head">
        <span className="dt-session-icon" aria-hidden="true"><Dumbbell size={20} /></span>
        <div className="dt-session-title">
          {kindLabel && <span className="dt-pill">{kindLabel}</span>}
          <h3>{tc(workout.title)}</h3>
          <p>{tc(workout.description)}</p>
        </div>
        {done && <span className="dt-done-chip"><CheckCircle2 size={16} aria-hidden="true" />{t('Completed')}</span>}
      </div>
      <div className="dt-session-meta">
        <span><Timer size={15} aria-hidden="true" />{t('{n} min', { n: workout.duration })}</span>
        <span><Flame size={15} aria-hidden="true" />{t('~{n} kcal', { n: kcal })}</span>
        <span><Dumbbell size={15} aria-hidden="true" />{t('{n} exercises', { n: workout.exercises.length })}</span>
      </div>
      <div className="dt-session-cta dt-session-cta--top">
        {done && log ? (
          <Link className="primary-button dt-start-button" to={`/summary/${log.id}`}>
            <CheckCircle2 size={18} aria-hidden="true" />{t('View summary')}
          </Link>
        ) : (
          <Link className="primary-button dt-start-button" to={`/train/${workout.id}`}>
            <Play size={18} fill="currentColor" aria-hidden="true" />{t('Start workout')}
          </Link>
        )}
        <button type="button" className="secondary-button dt-edit-button" onClick={() => onEdit(workout)}>
          <Pencil size={16} aria-hidden="true" />{t('Edit workout')}
        </button>
      </div>
      <ul className="dt-exercise-list">
        {workout.exercises.map((ex) => {
          const muscles = musclesFor(ex.id)
          const names = muscles.map((m) => muscleLabels[m][zh ? 1 : 0])
          const mapLabel = names.length
            ? t('Target muscles: {list}', { list: names.join(', ') })
            : t('Muscles: not mapped')
          return (
            <li key={ex.id} className="dt-exercise-row">
              <ExerciseThumb id={ex.id} name={exName(ex.id, ex.name)} size="md" />
              <div className="dt-exercise-info">
                <button type="button" className="dt-exercise-name" onClick={() => onGuide(ex)}>
                  {exName(ex.id, ex.name)}
                  <Info size={14} aria-hidden="true" />
                </button>
                <div className="dt-exercise-meta">
                  <span className="dt-exercise-dose">{ex.sets} × {tc(ex.reps)}</span>
                  {names.length > 0 && (
                    <span className="ev-muscle-chips">
                      {names.slice(0, 2).map((muscle) => <span key={muscle} className="ev-muscle-chip">{muscle}</span>)}
                    </span>
                  )}
                  <span className="dt-exercise-rest">{t('{n}s rest', { n: ex.restSeconds })}</span>
                  <span className="dt-exercise-last">{lastLabel(ex)}</span>
                </div>
                <span className="dt-visually-hidden">
                  <CompactMuscleMap targets={muscles} size="xs" label={mapLabel} />
                </span>
              </div>
              <div className="dt-exercise-actions">
                {done && log ? (
                  <Link
                    className="icon-button dt-exercise-log"
                    to={`/summary/${log.id}`}
                    aria-label={t('Completed {name}', { name: exName(ex.id, ex.name) })}
                    title={t('View summary')}
                  >
                    <CheckCircle2 size={18} aria-hidden="true" />
                  </Link>
                ) : (
                  <Link
                    className="icon-button dt-exercise-log"
                    to={`/train/${workout.id}`}
                    aria-label={t('Log {name}', { name: exName(ex.id, ex.name) })}
                    title={t('Log {name}', { name: exName(ex.id, ex.name) })}
                  >
                    <Check size={18} aria-hidden="true" />
                  </Link>
                )}
                <button
                  type="button"
                  className="secondary-button small dt-swap-button"
                  aria-label={t('Swap {name}', { name: exName(ex.id, ex.name) })}
                  onClick={() => onSwap(workout, ex)}
                >
                  <Repeat2 size={15} aria-hidden="true" />
                  <span className="dt-swap-label">{t('Swap')}</span>
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </article>
  )
}
