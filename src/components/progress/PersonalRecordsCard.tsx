import { useMemo } from 'react'
import { Award } from 'lucide-react'
import { useStore } from '../../storeContext'
import { useI18n } from '../../i18n'
import { SectionTitle } from '../ui'
import { personalRecords } from '../../lib/training'
import { shortDate } from '../../lib/dates'
import { toDisplayWeight, wUnit } from '../../lib/units'
import { SmallEmpty } from './SmallEmpty'

export function PersonalRecordsCard() {
  const { state } = useStore()
  const { t, exName } = useI18n()
  const unit = state.profile.unit
  const prs = useMemo(() => personalRecords(state.logs, state.workouts).slice(0, 3), [state.logs, state.workouts])
  return (
    <section className="panel pv-card pv-records" data-testid="personal-records">
      <SectionTitle title={t('Personal records')} subtitle={t('Best estimated one-rep max (Epley) per exercise')} />
      {prs.length === 0 ? (
        <SmallEmpty icon={<Award aria-hidden="true" />} title={t('No records yet')} text={t('Log weights and reps during a workout to track strength.')} />
      ) : (
        <ol className="pv-pr-list">
          {prs.map((r, i) => (
            <li key={r.exerciseId}>
              <span className="pv-pr-rank" aria-hidden="true">{i + 1}</span>
              <div className="pv-pr-main">
                <div className="pv-pr-top">
                  <strong>{exName(r.exerciseId, r.name)}</strong>
                  <span className="pv-pr-value">{toDisplayWeight(r.weightKg, unit)} {wUnit(unit)} × {r.reps}</span>
                </div>
                <small>e1RM {toDisplayWeight(r.e1rm, unit).toFixed(0)} {wUnit(unit)} · {shortDate(r.date)}</small>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
