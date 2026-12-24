import { Dumbbell, Target, UtensilsCrossed } from 'lucide-react'
import { useStore } from '../../storeContext'
import { useI18n } from '../../i18n'
import { dailyActions } from '../../lib/daily'
import { today } from '../../lib/dates'

/** Compact snapshot of today shown in the chat thread when the conversation is empty. */
export function CoachGlance() {
  const { state } = useStore()
  const { t, tc } = useI18n()
  const info = dailyActions(state, today())
  const kcalLeft = Math.round(info.targets.kcal - info.eaten.kcal)
  const workoutTitle = info.done ? t('Done for today') : info.workout ? tc(info.workout.title) : t('No workout planned')

  return (
    <section className="coach-glance-card" aria-label={t('Today so far')}>
      <div className="coach-glance-head">
        <h3>{t('Today so far')}</h3>
      </div>
      <div className="coach-glance-grid">
        <div className="coach-glance-item">
          <span className="coach-glance-icon" aria-hidden="true"><UtensilsCrossed size={15} /></span>
          <span className="coach-glance-copy">
            <small>{t('Left to eat')}</small>
            <strong>{kcalLeft >= 0 ? t('{n} kcal to go', { n: kcalLeft }) : t('{n} kcal over', { n: Math.abs(kcalLeft) })}</strong>
          </span>
        </div>
        <div className="coach-glance-item">
          <span className="coach-glance-icon" aria-hidden="true"><Dumbbell size={15} /></span>
          <span className="coach-glance-copy">
            <small>{t('Training today')}</small>
            <strong>{workoutTitle}</strong>
          </span>
        </div>
        <div className="coach-glance-item">
          <span className="coach-glance-icon" aria-hidden="true"><Target size={15} /></span>
          <span className="coach-glance-copy">
            <small>{t('Current goal')}</small>
            <strong>{t(state.profile.goal)}</strong>
          </span>
        </div>
      </div>
    </section>
  )
}
