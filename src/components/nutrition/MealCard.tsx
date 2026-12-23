import { BookmarkPlus, Coffee, Copy, Cookie, Moon, Plus, Sun, Trash2 } from 'lucide-react'
import { useI18n } from '../../i18n'
import { sumFoods } from '../../lib/nutrition'
import type { FoodEntry, Meal } from '../../types'
import { BowlArt } from './FoodArt'

const ICONS: Record<Meal, typeof Coffee> = { breakfast: Coffee, lunch: Sun, dinner: Moon, snack: Cookie }

export function MealCard({ meal, label, items, yesterday, onAdd, onRemove, onEdit, onSaveMeal, onCopyYesterday }: {
  meal: Meal
  label: string
  items: FoodEntry[]
  yesterday: FoodEntry[]
  onAdd: (meal: Meal) => void
  onRemove: (id: string) => void
  onEdit: (entry: FoodEntry) => void
  onSaveMeal: (meal: Meal, items: FoodEntry[]) => void
  onCopyYesterday: (meal: Meal, items: FoodEntry[]) => void
}) {
  const { t } = useI18n()
  const Icon = ICONS[meal]
  const sum = sumFoods(items)
  const titleId = `fv-meal-${meal}`
  return (
    <section className={`fv-card fv-meal panel meal-card fv-meal-${meal}`} aria-labelledby={titleId}>
      <header className="fv-meal-head">
        <span className="fv-meal-icon" aria-hidden="true"><Icon size={20} /></span>
        <div className="fv-meal-title">
          <h2 id={titleId}>{label}</h2>
          <p>{items.length ? t('{kcal} kcal · P {p} · C {c} · F {f}', { kcal: sum.kcal, p: Math.round(sum.protein), c: Math.round(sum.carbs), f: Math.round(sum.fat) }) : t('Nothing logged')}</p>
        </div>
        <div className="fv-meal-actions">
          {items.length > 0 && (
            <button type="button" className="fv-icon-btn" aria-label={t('Save as a meal')} title={t('Save as a meal')} onClick={() => onSaveMeal(meal, items)}>
              <BookmarkPlus size={18} aria-hidden="true" />
            </button>
          )}
          <button type="button" className="fv-btn fv-btn-soft fv-add-meal" title={t('Add to {meal}', { meal: label })} onClick={() => onAdd(meal)}>
            <Plus size={17} aria-hidden="true" />{t('Add')}
          </button>
        </div>
      </header>

      {items.length > 0 ? (
        <ul className="fv-food-list food-list">
          {items.map((f) => (
            <li key={f.id}>
              <div className="fv-food-main">
                <button type="button" className="fv-food-name link-button food-edit" title={t('Edit {name}', { name: f.name })} onClick={() => onEdit(f)}>{f.name}</button>
                <small className="fv-food-meta">
                  {f.grams ? <span>{Math.round(f.grams)} g</span> : null}
                  <span className="fv-macro-line">
                    <span><i className="fv-dot dot-protein" aria-hidden="true" />P {Math.round(f.protein)}</span>
                    <span><i className="fv-dot dot-carbs" aria-hidden="true" />C {Math.round(f.carbs)}</span>
                    <span><i className="fv-dot dot-fat" aria-hidden="true" />F {Math.round(f.fat)}</span>
                  </span>
                  {(f.source === 'ai' || f.source === 'photo') && <em className="fv-ai-tag">{t('AI estimate')}</em>}
                </small>
              </div>
              <b className="fv-food-kcal">{f.kcal}<small>kcal</small></b>
              <button type="button" className="fv-icon-btn danger" aria-label={t('Remove {name}', { name: f.name })} onClick={() => onRemove(f.id)}>
                <Trash2 size={17} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="fv-meal-empty">
          <BowlArt label={t('An empty bowl ready for your meal')} className="fv-art-small" />
          <p>{t('Nothing logged for {meal} yet.', { meal: label })}</p>
        </div>
      )}

      {yesterday.length > 0 && (
        <button type="button" className="fv-copy-meal copy-meal" onClick={() => onCopyYesterday(meal, yesterday)}>
          <Copy size={15} aria-hidden="true" />{t('Copy from yesterday')}
          <small>{t('{n} items · {kcal} kcal', { n: yesterday.length, kcal: sumFoods(yesterday).kcal })}</small>
        </button>
      )}
    </section>
  )
}
