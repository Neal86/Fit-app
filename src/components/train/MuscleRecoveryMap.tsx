import { useMemo } from 'react'
import { useI18n } from '../../i18n'
import { MUSCLES, muscleLabels } from '../../lib/muscles'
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
  const { t, lang } = useI18n()
  const zh = lang === 'zh'
  const freshness = useMemo(() => muscleFreshness(logs), [logs])
  const muscleLabel = (m: typeof MUSCLES[number]) => muscleLabels[m][zh ? 1 : 0]
  const tones: Record<typeof MUSCLES[number], MuscleTone> = {} as Record<typeof MUSCLES[number], MuscleTone>
  for (const m of MUSCLES) tones[m] = freshness[m].status
  const summary = MUSCLES.map((m) => `${muscleLabel(m)}: ${t(STATUS_LABEL[freshness[m].status])}`).join('; ')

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
