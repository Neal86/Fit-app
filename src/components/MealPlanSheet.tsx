import { useMemo, useState } from 'react'
import { Copy } from 'lucide-react'
import { useI18n } from '../i18n'
import { ES_FOODS } from '../i18n/es'
import { Modal } from './ui'
import { round1 } from '../lib/nutrition'
import {
  generateMealPlan,
  loadMealPlanState,
  mealPlanFood,
  planDayTotals,
  regenerateMeal,
  saveMealPlanState,
  shoppingList,
  type MealPlan,
  type MealPlanItem,
  type ShoppingCategory,
} from '../lib/mealPlan'
import type { Meal } from '../types'
import '../meal-plan.css'

export type MealPlanLogItem = { name: string; grams?: number; kcal: number; protein: number; carbs: number; fat: number; source: 'library' }

type Props = {
  targets: { kcal: number; protein: number }
  onLog: (items: MealPlanLogItem[], meal: Meal) => void
  onClose: () => void
}

const MEAL_LABELS: { key: Meal; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snack' },
]
const TAB_LABELS = [
  { key: 'plan', label: 'Plan' },
  { key: 'shopping', label: 'Shopping list' },
] as const

type StoreState = { plan: MealPlan | null; checked: string[]; seed: number }

export function MealPlanSheet({ targets, onLog, onClose }: Props) {
  const { t, lang } = useI18n()
  const [tab, setTab] = useState<'plan' | 'shopping'>('plan')
  const [state, setState] = useState<StoreState>(() => {
    const loaded = loadMealPlanState()
    return { plan: loaded.plan, checked: loaded.checked, seed: loaded.seed ?? 1 }
  })
  const [day, setDay] = useState(1)
  const [copied, setCopied] = useState(false)

  const persist = (next: StoreState) => {
    setState(next)
    saveMealPlanState({ plan: next.plan, checked: next.checked, seed: next.seed })
  }

  const createPlan = () => {
    const plan = generateMealPlan(targets, { days: 7, seed: state.seed })
    persist({ plan, checked: [], seed: state.seed })
    setDay(1)
    setCopied(false)
  }
  const newPlan = () => {
    const seed = state.seed + 1
    const plan = generateMealPlan(targets, { days: 7, seed })
    persist({ plan, checked: [], seed })
    setDay(1)
    setCopied(false)
  }
  const swapMeal = (dayNum: number, meal: Meal) => {
    if (!state.plan) return
    const seed = state.seed + 1
    const plan = regenerateMeal(state.plan, dayNum, meal, targets, seed)
    persist({ ...state, plan, seed })
    setCopied(false)
  }

  const foodName = (foodId: string) => {
    const food = mealPlanFood(foodId)
    if (!food) return foodId
    if (lang === 'zh' && food.zh) return food.zh
    if (lang === 'zh') return t(food.name)
    if (lang === 'es') return ES_FOODS[food.id] ?? t(food.name)
    return t(food.name)
  }

  const logMeal = (meal: Meal, items: MealPlanItem[]) => {
    const mapped: MealPlanLogItem[] = []
    for (const item of items) {
      const food = mealPlanFood(item.foodId)
      if (!food) continue
      mapped.push({
        name: food.name,
        grams: food.servingGrams !== undefined ? Math.round(food.servingGrams * item.servings * 10) / 10 : undefined,
        kcal: Math.round(food.kcal * item.servings),
        protein: round1(food.protein * item.servings),
        carbs: round1(food.carbs * item.servings),
        fat: round1(food.fat * item.servings),
        source: 'library',
      })
    }
    if (mapped.length) onLog(mapped, meal)
  }

  const list = useMemo(() => (state.plan ? shoppingList(state.plan) : []), [state.plan])

  const toggleChecked = (foodId: string) => {
    const checked = state.checked.includes(foodId) ? state.checked.filter((id) => id !== foodId) : [...state.checked, foodId]
    persist({ ...state, checked })
  }

  const amountText = (grams?: number, servings?: number) =>
    grams !== undefined ? t('{n} g', { n: grams }) : t('{n} servings', { n: servings ?? 0 })

  const copyList = async () => {
    const lines = list.map((item) => `- ${foodName(item.foodId)}: ${item.grams !== undefined ? `${item.grams} g` : t('{n} servings', { n: item.servings ?? 0 })}`).join('\n')
    try {
      await navigator.clipboard.writeText(lines)
    } catch {
      return
    }
    setCopied(true)
  }

  const plan = state.plan
  const dayNum = plan ? Math.min(day, plan.days.length) : 1
  const planDay = plan ? plan.days.find((d) => d.day === dayNum) ?? plan.days[0] : undefined
  const totals = plan ? planDayTotals(plan, dayNum) : { kcal: 0, protein: 0, carbs: 0, fat: 0 }

  const groups = useMemo(() => {
    const map = new Map<ShoppingCategory, typeof list>()
    for (const item of list) {
      const existing = map.get(item.category) ?? []
      existing.push(item)
      map.set(item.category, existing)
    }
    return map
  }, [list])

  return (
    <Modal title={t('Meal plan')} onClose={onClose}>
      <div className="mp-sheet">
        <div className="mp-tabs" role="group" aria-label={t('Meal plan')}>
          {TAB_LABELS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`fv-btn ${tab === item.key ? 'fv-btn-primary' : 'fv-btn-soft'}`}
              aria-pressed={tab === item.key}
              onClick={() => setTab(item.key)}
            >
              {t(item.label)}
            </button>
          ))}
        </div>

        {!plan ? (
          <div className="mp-empty">
            <p>{t('No meal plan yet. Create one from your targets in one tap.')}</p>
            <button type="button" className="fv-btn fv-btn-primary" onClick={createPlan}>{t('Create my 7-day plan')}</button>
          </div>
        ) : tab === 'plan' ? (
          <div className="mp-panel">
            <div className="mp-toolbar">
              <div className="mp-days" role="group" aria-label={t('Days')}>
                {plan.days.map((d) => (
                  <button
                    key={d.day}
                    type="button"
                    className={`fv-btn fv-btn-soft mp-day${d.day === dayNum ? ' active' : ''}`}
                    aria-pressed={d.day === dayNum}
                    onClick={() => setDay(d.day)}
                  >
                    {t('Day {n}', { n: d.day })}
                  </button>
                ))}
              </div>
              <button type="button" className="fv-btn fv-btn-soft" onClick={newPlan}>{t('New plan')}</button>
            </div>

            <p className="mp-totals">
              {t('{kcal} / {target} kcal', { kcal: totals.kcal, target: targets.kcal })} · {t('Protein {value} / {target} g', { value: totals.protein, target: targets.protein })}
            </p>

            {planDay?.meals.map((mealPlan) => {
              const mealLabel = MEAL_LABELS.find((m) => m.key === mealPlan.meal)?.label ?? mealPlan.meal
              const mealKcal = Math.round(mealPlan.items.reduce((sum, item) => {
                const food = mealPlanFood(item.foodId)
                return sum + (food ? food.kcal * item.servings : 0)
              }, 0))
              return (
                <section key={mealPlan.meal} className="mp-meal">
                  <header>
                    <h3>{t(mealLabel)}</h3>
                    <span>{t('{n} kcal', { n: mealKcal })}</span>
                  </header>
                  <ul className="mp-foods">
                    {mealPlan.items.map((item) => {
                      const food = mealPlanFood(item.foodId)
                      const itemKcal = food ? Math.round(food.kcal * item.servings) : 0
                      return (
                        <li key={item.foodId}>
                          <span className="mp-food-name">{foodName(item.foodId)}</span>
                          <span className="mp-food-meta">{t('{n} servings', { n: item.servings })} · {t('{n} kcal', { n: itemKcal })}</span>
                        </li>
                      )
                    })}
                  </ul>
                  <div className="mp-meal-actions">
                    <button type="button" className="fv-btn fv-btn-primary" onClick={() => logMeal(mealPlan.meal, mealPlan.items)}>{t('Log this meal')}</button>
                    <button type="button" className="fv-btn fv-btn-soft" onClick={() => swapMeal(dayNum, mealPlan.meal)}>{t('Swap')}</button>
                  </div>
                </section>
              )
            })}
          </div>
        ) : (
          <div className="mp-panel">
            <div className="mp-shop-actions">
              <button type="button" className="fv-btn fv-btn-primary" onClick={() => void copyList()}>
                <Copy size={16} aria-hidden="true" />{copied ? t('List copied') : t('Copy list')}
              </button>
              <button type="button" className="fv-btn fv-btn-soft" disabled={state.checked.length === 0} onClick={() => persist({ ...state, checked: [] })}>
                {t('Clear checked')}
              </button>
            </div>
            {list.length === 0 ? (
              <p className="mp-empty-text">{t('No meal plan yet. Create one from your targets in one tap.')}</p>
            ) : (
              [...groups.entries()].map(([category, items]) => (
                <section key={category} className="mp-shop-group">
                  <h3>{t(category)}</h3>
                  <ul>
                    {items.map((item) => {
                      const inputId = `mp-check-${item.foodId}`
                      return (
                        <li key={item.foodId}>
                          <input
                            id={inputId}
                            type="checkbox"
                            checked={state.checked.includes(item.foodId)}
                            onChange={() => toggleChecked(item.foodId)}
                          />
                          <label htmlFor={inputId}>
                            <span>{foodName(item.foodId)}</span>
                            <span className="mp-shop-amount">{amountText(item.grams, item.servings)}</span>
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}

export default MealPlanSheet
