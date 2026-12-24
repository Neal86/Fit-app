import { Eye } from 'lucide-react'
import { useI18n } from '../../i18n'

const SAMPLE = [
  { meal: 'Breakfast', food: 'Oats with berries', kcal: 320 },
  { meal: 'Lunch', food: 'Chicken salad', kcal: 520 },
  { meal: 'Dinner', food: 'Salmon and rice', kcal: 610 },
] as const

/** Small ghost sample of a logged day, shown only while the day is empty. */
export function DayGhost() {
  const { t } = useI18n()
  return (
    <section className="fv-ghost" aria-labelledby="fv-ghost-title">
      <header className="fv-ghost-head">
        <Eye size={16} aria-hidden="true" />
        <h2 id="fv-ghost-title">{t('What a logged day looks like')}</h2>
        <span className="fv-ghost-tag">{t('Sample')}</span>
      </header>
      <ul className="fv-ghost-list">
        {SAMPLE.map((row) => (
          <li key={row.meal}>
            <span className="fv-ghost-meal">{t(row.meal)}</span>
            <span className="fv-ghost-food">{t(row.food)}</span>
            <b>{row.kcal} kcal</b>
          </li>
        ))}
      </ul>
      <p className="fv-ghost-note">{t('A sample day appears here until you log your first food.')}</p>
    </section>
  )
}
