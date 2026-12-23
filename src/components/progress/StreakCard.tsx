import { Flame } from 'lucide-react'
import { useStore } from '../../storeContext'
import { useI18n } from '../../i18n'
import { SectionTitle } from '../ui'
import { streak } from '../../lib/progress'
import { SmallEmpty } from './SmallEmpty'

export function StreakCard() {
  const { state } = useStore()
  const { t } = useI18n()
  const days = streak(state)
  return (
    <section className="panel pv-card pv-streak" data-testid="streak-card">
      <SectionTitle title={t('Streak')} subtitle={t('Days in a row with a workout or food log')} />
      {days === 0 ? (
        <SmallEmpty icon={<Flame aria-hidden="true" />} title={t('No streak yet')} text={t('Log a workout or meal today to start one.')} />
      ) : (
        <>
          <p className="pv-sr">{t('Current streak: {n} days.', { n: days })}</p>
          <div className="pv-streak-body">
            <span className="pv-streak-flame" aria-hidden="true"><Flame size={28} /></span>
            <div>
              <strong className="pv-num">{days}</strong>
              <span className="pv-streak-label">{t('Day streak')}</span>
            </div>
          </div>
          <p className="pv-card-note">{t('Workouts or food logs keep it going.')}</p>
        </>
      )}
    </section>
  )
}
