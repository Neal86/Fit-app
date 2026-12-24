import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../i18n'
import { useStore } from '../../storeContext'
import { MUSCLES, muscleLabels } from '../../lib/muscles'
import { nextWorkout } from '../../lib/training'
import type { WorkoutLog } from '../../types'
import { CompactMuscleMap, type MuscleTone } from '../MuscleMap'
import { muscleFreshness, type FreshnessStatus } from './freshness'

const STATUS_LABEL: Record<FreshnessStatus, string> = {
  fresh: 'Fresh',
  recovering: 'Recovering',
  tired: 'Needs rest',
  neutral: 'No data',
}

export function MuscleRecoveryMap({ logs }: { logs: WorkoutLog[] }) {
  const { state } = useStore()
  const { t, lang } = useI18n()
  const zh = lang === 'zh'
  const freshness = useMemo(() => muscleFreshness(logs), [logs])
  const hasData = useMemo(
    () => logs.some((l) => (l.sets ?? []).some((s) => s.done) || l.completedExerciseIds.length > 0),
    [logs],
  )
  const muscleLabel = (m: typeof MUSCLES[number]) => muscleLabels[m][zh ? 1 : 0]
  const tones: Record<typeof MUSCLES[number], MuscleTone> = {} as Record<typeof MUSCLES[number], MuscleTone>
  for (const m of MUSCLES) tones[m] = hasData ? freshness[m].status : 'neutral'
  const summary = MUSCLES.map((m) => `${muscleLabel(m)}: ${t(STATUS_LABEL[hasData ? freshness[m].status : 'neutral'])}`).join('; ')

  if (!hasData) {
    const next = nextWorkout(state.workouts, logs)
    return (
      <section className="panel dt-recovery dt-recovery--empty" aria-labelledby="dt-recovery-title">
        <div className="dt-recovery-empty-body">
          <CompactMuscleMap tones={tones} size="sm" label={t('Muscle freshness map: {summary}', { summary })} />
          <div className="dt-recovery-empty-copy">
            <h2 id="dt-recovery-title">{t('Muscle freshness')}</h2>
            <p>{t('Log your first workout to see muscle recovery')}</p>
            <Link className="primary-button dt-recovery-start" to={next ? `/train/${next.id}` : '/train'}>
              {t('Start workout')}
            </Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="panel dt-recovery" aria-labelledby="dt-recovery-title">
      <div className="dt-recovery-head">
        <div>
          <h2 id="dt-recovery-title">{t('Muscle freshness')}</h2>
          <p>{t('Based on your recent logged sessions — not a medical recovery score.')}</p>
        </div>
        <ul className="dt-legend" aria-label={t('Freshness legend')}>
          {(['fresh', 'recovering', 'tired', 'neutral'] as FreshnessStatus[]).map((s) => (
            <li key={s}><i className={`dt-dot dt-dot--${s}`} aria-hidden="true" />{t(STATUS_LABEL[s])}</li>
          ))}
        </ul>
      </div>
      <div className="dt-recovery-body">
        <CompactMuscleMap tones={tones} size="sm" label={t('Muscle freshness map: {summary}', { summary })} />
        <ul className="dt-freshness-list">
          {MUSCLES.map((m) => (
            <li key={m}>
              <i className={`dt-dot dt-dot--${freshness[m].status}`} aria-hidden="true" />
              <span>{muscleLabel(m)}</span>
              <b>{t(STATUS_LABEL[freshness[m].status])}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
