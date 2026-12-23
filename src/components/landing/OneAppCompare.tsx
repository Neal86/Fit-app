import { Bot, Check, Dumbbell, TrendingUp, Utensils, X } from 'lucide-react'
import { useI18n } from '../../i18n'

const SEPARATE = ['Workout app', 'Food app', 'Coach or advice']
const TOGETHER = [
  { key: 'Workouts', icon: Dumbbell },
  { key: 'Meals', icon: Utensils },
  { key: 'AI coach', icon: Bot },
  { key: 'Progress', icon: TrendingUp },
] as const

export function OneAppCompare() {
  const { t } = useI18n()

  return (
    <div className="lp-one-app">
      <div className="lp-one-app-card lp-one-app-separate">
        <span className="lp-one-app-label">{t('The usual setup')}</span>
        <h3>{t('Three apps that never talk to each other')}</h3>
        <p>{t('Workouts in one app, food in another, and advice somewhere else. You end up copying numbers by hand.')}</p>
        <ul className="lp-one-app-list">
          {SEPARATE.map((label) => (
            <li key={label}>
              <span className="lp-one-app-mark is-separate" aria-hidden="true"><X size={14} /></span>
              {t(label)}
            </li>
          ))}
        </ul>
      </div>
      <div className="lp-one-app-card lp-one-app-together">
        <span className="lp-one-app-label">{t('With OkiFit')}</span>
        <h3>{t('One app, one plan, one shared log')}</h3>
        <p>{t('Your workouts, meals, AI coach and progress share the same plan and data, so every suggestion fits your day.')}</p>
        <ul className="lp-one-app-grid">
          {TOGETHER.map(({ key, icon: Icon }) => (
            <li key={key}>
              <span className="lp-one-app-icon" aria-hidden="true"><Icon size={17} /></span>
              <span>{t(key)}</span>
              <Check className="lp-one-app-check" size={15} aria-hidden="true" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
