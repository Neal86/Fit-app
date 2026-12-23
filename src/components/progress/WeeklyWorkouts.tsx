import { useMemo } from 'react'
import { Dumbbell } from 'lucide-react'
import { useStore } from '../../storeContext'
import { useI18n } from '../../i18n'
import { SectionTitle } from '../ui'
import { weeklySessions } from '../../lib/progress'
import { shortDate } from '../../lib/dates'
import { SmallEmpty } from './SmallEmpty'

export function WeeklyWorkouts() {
  const { state } = useStore()
  const { t } = useI18n()
  const weeks = useMemo(() => weeklySessions(state, 8), [state])
  const total = weeks.reduce((sum, w) => sum + w.sessions, 0)
  const max = Math.max(1, ...weeks.map((w) => w.sessions))
  const list = weeks.map((w) => w.sessions).join(', ')
  const summary = t('Workouts per week, last 8 weeks: {list}.', { list })
  const thisWeek = weeks[weeks.length - 1]?.sessions ?? 0

  return (
    <section className="panel pv-card pv-weekly" data-testid="weekly-workouts">
      <SectionTitle
        title={t('Weekly workouts')}
        subtitle={t('Sessions per week over the last 8 weeks.')}
        action={<span className="pv-pill">{t('{n} sessions this week', { n: thisWeek })}</span>}
      />
      {total === 0 ? (
        <SmallEmpty icon={<Dumbbell aria-hidden="true" />} title={t('No workouts yet')} text={t('Finish a workout to start your weekly chart.')} />
      ) : (
        <>
          <p className="pv-sr">{summary}</p>
          <div className="pv-bars" role="img" aria-label={summary}>
            {weeks.map((w, i) => (
              <div key={w.weekStart} className={`pv-bar-col${i === weeks.length - 1 ? ' current' : ''}`} title={shortDate(w.weekStart)}>
                <span className="pv-bar-value">{w.sessions || ''}</span>
                <div className="pv-bar-track">
                  <i style={{ height: `${w.sessions ? Math.max(8, (w.sessions / max) * 100) : 2}%` }} />
                </div>
                <span className="pv-bar-label">{shortDate(w.weekStart)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
