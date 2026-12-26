import { ChevronRight, Dumbbell, Flame, UtensilsCrossed } from 'lucide-react'
import { useStore } from '../../storeContext'
import { useI18n } from '../../i18n'
import { dailyActions } from '../../lib/daily'
import { today } from '../../lib/dates'
import { streak } from '../../lib/progress'

type CoachRailProps = {
  prompts: readonly string[]
  onPick: (prompt: string) => void
  disabled?: boolean
}

/** Desktop right rail: a read-only snapshot of today plus clickable prompt ideas. */
export function CoachRail({ prompts, onPick, disabled }: CoachRailProps) {
  const { state } = useStore()
  const { t, tc } = useI18n()
  const info = dailyActions(state, today())
  const days = streak(state)
  const kcalLeft = Math.round(info.targets.kcal - info.eaten.kcal)
  const workoutTitle = info.done ? t('Done for today') : info.workout ? tc(info.workout.title) : t('No workout planned')

  return (
    <aside className="coach-rail" aria-label={t('Today at a glance')}>
      <section className="coach-rail-card">
        <h2>{t('Today at a glance')}</h2>
        <ul className="coach-glance-list">
          <li className="coach-glance-row">
            <span className="coach-glance-icon" aria-hidden="true"><UtensilsCrossed size={17} /></span>
            <span className="coach-glance-copy">
              <small>{t('Calories left')}</small>
              <strong>{kcalLeft >= 0 ? t('{n} kcal left', { n: kcalLeft }) : t('{n} kcal over', { n: Math.abs(kcalLeft) })}</strong>
            </span>
          </li>
          <li className="coach-glance-row">
            <span className="coach-glance-icon" aria-hidden="true"><Dumbbell size={17} /></span>
            <span className="coach-glance-copy">
              <small>{t('Workout today')}</small>
              <strong>{workoutTitle}</strong>
            </span>
          </li>
          <li className="coach-glance-row">
            <span className="coach-glance-icon" aria-hidden="true"><Flame size={17} /></span>
            <span className="coach-glance-copy">
              <small>{t('Streak')}</small>
              <strong>{t('{n}-day streak', { n: days })}</strong>
            </span>
          </li>
        </ul>
      </section>

      <section className="coach-rail-card">
        <h2>{t('Try asking')}</h2>
        <ul className="coach-rail-prompts">
          {prompts.map((prompt) => (
            <li key={prompt}>
              <button
                type="button"
                className="coach-rail-prompt"
                disabled={disabled}
                aria-label={t('Ask: {prompt}', { prompt: t(prompt) })}
                onClick={() => onPick(prompt)}
              >
                <span>{t(prompt)}</span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  )
}
