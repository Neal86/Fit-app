import { describe, expect, it } from 'vitest'
import { FOODS } from './lib/foods'
import { generateMealPlan, planDayTotals, regenerateMeal, shoppingList, type MealPlan, type MealPlanTargets } from './lib/mealPlan'

const targetsList: MealPlanTargets[] = [
  { kcal: 1600, protein: 120 },
  { kcal: 2200, protein: 160 },
  { kcal: 3000, protein: 200 },
]

const mainProtein = (plan: MealPlan, day: number, meal: 'lunch' | 'dinner') => {
  const d = plan.days.find((x) => x.day === day)
  return d?.meals.find((m) => m.meal === meal)?.items[0]?.foodId
}

describe('meal plan logic', () => {
  it('hits calorie and protein targets for each profile', () => {
    for (const targets of targetsList) {
      const plan = generateMealPlan(targets, { days: 7, seed: 42 })
      expect(plan.days).toHaveLength(7)
      for (const d of plan.days) {
        expect(d.meals.map((m) => m.meal)).toEqual(['breakfast', 'lunch', 'dinner', 'snack'])
        const totals = planDayTotals(plan, d.day)
        expect(totals.kcal, `${targets.kcal} day ${d.day}`).toBeGreaterThanOrEqual(targets.kcal * 0.9)
        expect(totals.kcal, `${targets.kcal} day ${d.day}`).toBeLessThanOrEqual(targets.kcal * 1.1)
        expect(totals.protein, `${targets.kcal} protein day ${d.day}`).toBeGreaterThanOrEqual(targets.protein * 0.9)
        for (const m of d.meals) {
          for (const item of m.items) {
            expect(FOODS.some((f) => f.id === item.foodId)).toBe(true)
            expect(item.servings).toBeGreaterThanOrEqual(0.5)
            expect(item.servings).toBeLessThanOrEqual(3)
            expect(Math.round(item.servings * 2) / 2).toBe(item.servings)
          }
        }
      }
    }
  })

  it('is deterministic for the same seed and varies with another seed', () => {
    const a = generateMealPlan({ kcal: 2200, protein: 160 }, { days: 3, seed: 7 })
    const b = generateMealPlan({ kcal: 2200, protein: 160 }, { days: 3, seed: 7 })
    const c = generateMealPlan({ kcal: 2200, protein: 160 }, { days: 3, seed: 8 })
    expect(a.days).toEqual(b.days)
    expect(a.days).not.toEqual(c.days)
  })

  it('never repeats the same main protein for lunch and dinner or on consecutive days', () => {
    for (const targets of targetsList) {
      const plan = generateMealPlan(targets, { days: 7, seed: 3 })
      for (let day = 1; day <= 7; day++) {
        const lunch = mainProtein(plan, day, 'lunch')
        const dinner = mainProtein(plan, day, 'dinner')
        expect(lunch).toBeTruthy()
        expect(dinner).toBeTruthy()
        expect(lunch).not.toBe(dinner)
        if (day > 1) {
          const prevLunch = mainProtein(plan, day - 1, 'lunch')
          const prevDinner = mainProtein(plan, day - 1, 'dinner')
          expect(lunch).not.toBe(prevLunch)
          expect(lunch).not.toBe(prevDinner)
          expect(dinner).not.toBe(prevLunch)
          expect(dinner).not.toBe(prevDinner)
        }
      }
    }
  })

  it('honors exclude and regenerates a single meal', () => {
    const targets = { kcal: 2000, protein: 150 }
    const plan = generateMealPlan(targets, { days: 2, seed: 5, exclude: ['tofu', 'spinach'] })
    const ids = plan.days.flatMap((d) => d.meals.flatMap((m) => m.items.map((i) => i.foodId)))
    expect(ids).not.toContain('tofu')
    expect(ids).not.toContain('spinach')
    const swapped = regenerateMeal(plan, 1, 'lunch', targets, 6, { exclude: ['tofu', 'spinach'] })
    expect(swapped.days[0].meals.find((m) => m.meal === 'lunch')?.items).not.toEqual(plan.days[0].meals.find((m) => m.meal === 'lunch')?.items)
    expect(swapped.days[1]).toEqual(plan.days[1])
    const totals = planDayTotals(swapped, 1)
    expect(totals.kcal).toBeGreaterThanOrEqual(targets.kcal * 0.9)
    expect(totals.kcal).toBeLessThanOrEqual(targets.kcal * 1.1)
  })

  it('aggregates and sorts the shopping list, falling back to servings without grams', () => {
    const plan: MealPlan = {
      createdAt: '2026-01-01T00:00:00.000Z',
      days: [
        {
          day: 1,
          meals: [
            { meal: 'breakfast', items: [{ foodId: 'banana', servings: 2 }, { foodId: 'sushi', servings: 1.5 }] },
            { meal: 'dinner', items: [{ foodId: 'banana', servings: 1 }, { foodId: 'chicken-breast', servings: 2 }] },
          ],
        },
      ],
    }
    const list = shoppingList(plan)
    const banana = list.find((i) => i.foodId === 'banana')
    expect(banana).toMatchObject({ name: 'Banana', grams: 354, category: 'Produce' })
    const chicken = list.find((i) => i.foodId === 'chicken-breast')
    expect(chicken).toMatchObject({ grams: 200, category: 'Protein' })
    const sushi = list.find((i) => i.foodId === 'sushi')
    expect(sushi?.grams).toBeUndefined()
    expect(sushi?.servings).toBe(1.5)
    expect(sushi?.category).toBe('Pantry')
    const order = list.map((i) => i.category)
    expect(order.indexOf('Protein')).toBeLessThan(order.indexOf('Produce'))
    expect(order.indexOf('Produce')).toBeLessThan(order.indexOf('Pantry'))
    const eggList = shoppingList({ createdAt: '', days: [{ day: 1, meals: [{ meal: 'snack', items: [{ foodId: 'apple', servings: 1 }, { foodId: 'berries', servings: 1 }] }] }] })
    expect(eggList.map((i) => i.name)).toEqual(['Apple', 'Blueberries'])
  })
})
