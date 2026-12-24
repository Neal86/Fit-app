import { BookmarkPlus, Copy, Plus, Trash2 } from 'lucide-react'
import { useI18n } from '../../i18n'
import { sumFoods } from '../../lib/nutrition'
import type { FoodEntry, Meal } from '../../types'
import { BowlArt } from './FoodArt'
import { FoodGlyph, MealArt } from './FoodGlyphs'

function MacroBar({ protein, carbs, fat }: { protein: number; carbs: number; fat: number }) {
  const { t } = useI18n()
  const p = Math.max(0, protein)
  const c = Math.max(0, carbs)
  const f = Math.max(0, fat)
  const kcalP = p * 4
  const kcalC = c * 4
  const kcalF = f * 9
  const total = kcalP + kcalC + kcalF
  const pct = (value: number) => (total > 0 ? Math.round((value / total) * 1000) / 10 : 0)
  return (
    <div className="fv-macro-bar" role="img" aria-label={t('Macros: protein {p} g, carbs {c} g, fat {f} g', { p: Math.round(p), c: Math.round(c), f: Math.round(f) })}>
      <i className="fv-mb-protein" style={{ width: `${pct(kcalP)}%` }} />
      <i className="fv-mb-carbs" style={{ width: `${pct(kcalC)}%` }} />
      <i className="fv-mb-fat" style={{ width: `${pct(kcalF)}%` }} />
    </div>
  )
}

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
  const sum = sumFoods(items)
  const titleId = `fv-meal-${meal}`
  return (
    <section className={`fv-card fv-meal panel meal-card fv-meal-${meal}`} aria-labelledby={titleId}>
      <header className="fv-meal-head">
        <MealArt meal={meal} />
        <div className="fv-meal-title">
          <h2 id={titleId}>{label}</h2>
          {items.length ? (
            <p>
              <b className="fv-meal-kcal">{sum.kcal} kcal</b>
              <span>{t('P {p} · C {c} · F {f}', { p: Math.round(sum.protein), c: Math.round(sum.carbs), f: Math.round(sum.fat) })}</span>
            </p>
          ) : (
            <p>{t('Nothing logged')}</p>
          )}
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

      <MacroBar protein={sum.protein} carbs={sum.carbs} fat={sum.fat} />

      {items.length > 0 ? (
        <ul className="fv-food-list food-list">
          {items.map((f) => (
            <li key={f.id}>
              <FoodGlyph name={f.name} />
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
          <div className="fv-meal-empty-copy">
            <p>{t('Nothing logged for {meal} yet.', { meal: label })}</p>
            <small>{t('Tap + Add to log your first item.')}</small>
          </div>
          <button type="button" className="fv-empty-add" aria-label={t('Add to {meal}', { meal: label })} onClick={() => onAdd(meal)}>
            <Plus size={15} aria-hidden="true" />{t('Add')}
          </button>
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
