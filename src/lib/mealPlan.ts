import { FOODS } from './foods'
import { round1 } from './nutrition'
import type { Meal } from '../types'

export type MealPlanItem = { foodId: string; servings: number }
export type MealPlanMeal = { meal: Meal; items: MealPlanItem[] }
export type MealPlanDay = { day: number; meals: MealPlanMeal[] }
export type MealPlan = { createdAt: string; days: MealPlanDay[] }
export type MealPlanTargets = { kcal: number; protein: number }
export type MealPlanOptions = { days?: number; seed?: number; exclude?: string[] }

export type ShoppingCategory = 'Protein' | 'Grains' | 'Produce' | 'Dairy' | 'Pantry'
export type ShoppingItem = { foodId: string; name: string; grams?: number; servings?: number; category: ShoppingCategory }
export type MealPlanTotals = { kcal: number; protein: number; carbs: number; fat: number }

export const MEALPLAN_STORAGE_KEY = 'okifit-mealplan-v1'
export type MealPlanState = { plan: MealPlan | null; checked: string[]; seed?: number }

const MEAL_ORDER: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack']
export const MEAL_SPLIT: Record<Meal, number> = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snack: 0.1 }
const SERVING_STEPS = [0.5, 1, 1.5, 2, 2.5, 3]
const CATEGORY_ORDER: ShoppingCategory[] = ['Protein', 'Grains', 'Produce', 'Dairy', 'Pantry']

const BREAKFAST_PROTEIN = ['whey', 'greek-yogurt', 'cottage']
const BREAKFAST_CARB = ['oats', 'bread-wholewheat', 'sweet-potato']
const BREAKFAST_FRUIT = ['banana', 'berries', 'apple', 'orange', 'milk', 'soy-milk']
const MAIN_PROTEIN = ['chicken-breast', 'salmon', 'tuna', 'beef-lean', 'tofu', 'shrimp', 'pork-loin', 'chicken-thigh', 'fish-steamed', 'lentils', 'chickpeas']
const MAIN_CARB = ['white-rice', 'brown-rice', 'quinoa', 'pasta', 'potato', 'sweet-potato', 'noodles', 'bread-wholewheat']
const VEG = ['broccoli', 'spinach', 'salad']
const SNACK_BASE = ['greek-yogurt', 'cottage', 'milk', 'soy-milk', 'banana', 'apple', 'berries', 'orange']
const SNACK_EXTRA = ['almonds', 'peanut-butter', 'cheese']

const CATEGORY: Record<string, ShoppingCategory> = {
  egg: 'Protein', 'egg-white': 'Protein', 'chicken-breast': 'Protein', 'chicken-thigh': 'Protein',
  'beef-lean': 'Protein', 'pork-loin': 'Protein', salmon: 'Protein', tuna: 'Protein', shrimp: 'Protein',
  tofu: 'Protein', lentils: 'Protein', chickpeas: 'Protein', 'fish-steamed': 'Protein',
  oats: 'Grains', 'white-rice': 'Grains', 'brown-rice': 'Grains', quinoa: 'Grains', pasta: 'Grains',
  noodles: 'Grains', 'bread-wholewheat': 'Grains', potato: 'Grains', 'sweet-potato': 'Grains',
  corn: 'Grains', mantou: 'Grains',
  banana: 'Produce', apple: 'Produce', berries: 'Produce', orange: 'Produce', broccoli: 'Produce',
  spinach: 'Produce', salad: 'Produce', avocado: 'Produce', watermelon: 'Produce', 'stirfry-greens': 'Produce',
  'greek-yogurt': 'Dairy', milk: 'Dairy', 'soy-milk': 'Dairy', cheese: 'Dairy', cottage: 'Dairy',
  whey: 'Pantry', almonds: 'Pantry', 'peanut-butter': 'Pantry', 'olive-oil': 'Pantry',
  'dark-chocolate': 'Pantry', peanuts: 'Pantry',
}

const FOOD_BY_ID = new Map(FOODS.map((f) => [f.id, f]))

function rngFor(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function filterPool(ids: string[], exclude: Set<string>) {
  return ids.filter((id) => !exclude.has(id) && FOOD_BY_ID.has(id))
}

function mealPools(meal: Meal, exclude: Set<string>): string[][] {
  if (meal === 'breakfast') return [filterPool(BREAKFAST_PROTEIN, exclude), filterPool(BREAKFAST_CARB, exclude), filterPool(BREAKFAST_FRUIT, exclude)]
  if (meal === 'snack') return [filterPool(SNACK_BASE, exclude), filterPool(SNACK_EXTRA, exclude)]
  return [filterPool(MAIN_PROTEIN, exclude), filterPool(MAIN_CARB, exclude), filterPool(VEG, exclude)]
}

function pickFrom(list: string[], rand: () => number, avoid?: Set<string>) {
  if (!list.length) return undefined
  const start = Math.floor(rand() * list.length)
  for (let i = 0; i < list.length; i++) {
    const id = list[(start + i) % list.length]
    if (!avoid || !avoid.has(id)) return id
  }
  return list[start]
}

function macrosOf(items: MealPlanItem[]) {
  let kcal = 0, protein = 0, carbs = 0, fat = 0
  for (const it of items) {
    const f = FOOD_BY_ID.get(it.foodId)
    if (!f) continue
    kcal += f.kcal * it.servings
    protein += f.protein * it.servings
    carbs += f.carbs * it.servings
    fat += f.fat * it.servings
  }
  return { kcal, protein, carbs, fat }
}

function solveServings(foodIds: string[], kcalTarget: number, proteinTarget: number): MealPlanItem[] {
  if (!foodIds.length) return []
  let best: MealPlanItem[] = foodIds.map((foodId) => ({ foodId, servings: 1 }))
  let bestScore = Infinity
  const current: MealPlanItem[] = foodIds.map((foodId) => ({ foodId, servings: 0.5 }))
  const walk = (idx: number) => {
    if (idx < foodIds.length) {
      for (const s of SERVING_STEPS) {
        current[idx].servings = s
        walk(idx + 1)
      }
      return
    }
    const m = macrosOf(current)
    const score = Math.abs(m.kcal - kcalTarget) / Math.max(1, kcalTarget) + 1.5 * Math.max(0, proteinTarget - m.protein) / Math.max(1, proteinTarget)
    if (score < bestScore - 1e-9) {
      bestScore = score
      best = current.map((it) => ({ ...it }))
    }
  }
  walk(0)
  return best
}

function dayScore(kcal: number, protein: number, kcalTarget: number, proteinTarget: number) {
  const k = kcal / Math.max(1, kcalTarget)
  const p = protein / Math.max(1, proteinTarget)
  let score = Math.abs(k - 1) + 0.25 * Math.max(0, 1 - k)
  if (k > 1.1) score += (k - 1.1) * 30
  if (k < 0.9) score += (0.9 - k) * 30
  if (p < 0.9) score += (0.9 - p) * 30
  if (p < 1) score += (1 - p) * 1
  return score
}

function refineDay(meals: MealPlanMeal[], kcalTarget: number, proteinTarget: number) {
  const items = meals.flatMap((m) => m.items)
  if (!items.length) return meals
  const score = () => {
    const m = macrosOf(items)
    return dayScore(m.kcal, m.protein, kcalTarget, proteinTarget)
  }
  let current = score()
  for (let round = 0; round < 60; round++) {
    let bestNext = current
    let bestIdx = -1
    let bestServings = 0
    for (let i = 0; i < items.length; i++) {
      for (const delta of [-0.5, 0.5]) {
        const next = Math.round((items[i].servings + delta) * 2) / 2
        if (next < 0.5 || next > 3) continue
        const prev = items[i].servings
        items[i].servings = next
        const s = score()
        items[i].servings = prev
        if (s < bestNext - 1e-9) {
          bestNext = s
          bestIdx = i
          bestServings = next
        }
      }
    }
    if (bestIdx === -1) break
    items[bestIdx].servings = bestServings
    current = bestNext
  }
  return meals
}

function mainProteinOf(meal: MealPlanMeal | undefined) {
  return meal?.items[0]?.foodId
}

function buildMeal(meal: Meal, targets: MealPlanTargets, exclude: Set<string>, rand: () => number, avoid?: Set<string>): MealPlanMeal {
  const pools = mealPools(meal, exclude)
  const chosen: string[] = []
  pools.forEach((pool, idx) => {
    const id = pickFrom(pool, rand, idx === 0 && (meal === 'lunch' || meal === 'dinner') ? avoid : undefined)
    if (id) chosen.push(id)
  })
  const kcalTarget = targets.kcal * MEAL_SPLIT[meal]
  const proteinTarget = targets.protein * MEAL_SPLIT[meal]
  return { meal, items: solveServings(chosen, kcalTarget, proteinTarget) }
}

export function generateMealPlan(targets: MealPlanTargets, opts: MealPlanOptions = {}): MealPlan {
  const days = Math.max(1, Math.round(opts.days ?? 7))
  const seed = opts.seed ?? 1
  const exclude = new Set(opts.exclude ?? [])
  const rand = rngFor(seed)
  const planDays: MealPlanDay[] = []
  let prevProteins = new Set<string>()
  for (let d = 1; d <= days; d++) {
    const meals: MealPlanMeal[] = []
    let lunchProtein: string | undefined
    for (const meal of MEAL_ORDER) {
      if (meal === 'lunch') {
        const built = buildMeal(meal, targets, exclude, rand, new Set(prevProteins))
        lunchProtein = mainProteinOf(built)
        meals.push(built)
      } else if (meal === 'dinner') {
        const avoid = new Set(prevProteins)
        if (lunchProtein) avoid.add(lunchProtein)
        meals.push(buildMeal(meal, targets, exclude, rand, avoid))
      } else {
        meals.push(buildMeal(meal, targets, exclude, rand))
      }
    }
    refineDay(meals, targets.kcal, targets.protein)
    const dayProteins = meals.filter((m) => m.meal === 'lunch' || m.meal === 'dinner').map((m) => mainProteinOf(m)).filter((id): id is string => Boolean(id))
    prevProteins = new Set(dayProteins)
    planDays.push({ day: d, meals })
  }
  return { createdAt: new Date().toISOString(), days: planDays }
}

export function regenerateMeal(plan: MealPlan, day: number, meal: Meal, targets: MealPlanTargets, seed: number, opts: Pick<MealPlanOptions, 'exclude'> = {}): MealPlan {
  const exclude = new Set(opts.exclude ?? [])
  const planDay = plan.days.find((d) => d.day === day)
  if (!planDay) return plan
  const avoid = new Set<string>()
  for (const other of planDay.meals) {
    if ((meal === 'lunch' || meal === 'dinner') && (other.meal === 'lunch' || other.meal === 'dinner') && other.meal !== meal) {
      const id = mainProteinOf(other)
      if (id) avoid.add(id)
    }
  }
  const prevDay = plan.days.find((d) => d.day === day - 1)
  if (prevDay && (meal === 'lunch' || meal === 'dinner')) {
    for (const m of prevDay.meals) {
      if (m.meal === 'lunch' || m.meal === 'dinner') {
        const id = mainProteinOf(m)
        if (id) avoid.add(id)
      }
    }
  }
  const rand = rngFor(seed)
  const next = buildMeal(meal, targets, exclude, rand, avoid)
  const current = planDay.meals.find((m) => m.meal === meal)
  if (current && current.items[0] && next.items[0] && current.items[0].foodId === next.items[0].foodId && (meal === 'lunch' || meal === 'dinner')) {
    const pools = filterPool(MAIN_PROTEIN, exclude).filter((id) => id !== current.items[0].foodId && !avoid.has(id))
    const alt = pickFrom(pools, rand)
    if (alt) {
      const kcalTarget = targets.kcal * MEAL_SPLIT[meal]
      const proteinTarget = targets.protein * MEAL_SPLIT[meal]
      const foodIds = next.items.map((it, idx) => (idx === 0 ? alt : it.foodId))
      next.items = solveServings(foodIds, kcalTarget, proteinTarget)
    }
  }
  const updatedMeals = planDay.meals.map((m) => (m.meal === meal ? next : m))
  const merged: MealPlanDay = { ...planDay, meals: updatedMeals }
  refineDay(merged.meals, targets.kcal, targets.protein)
  const days = plan.days.map((d) => (d.day === day ? merged : d))
  return { ...plan, days }
}

export function planDayTotals(plan: MealPlan, day: number): MealPlanTotals {
  const planDay = plan.days.find((d) => d.day === day)
  if (!planDay) return { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  const all = planDay.meals.flatMap((m) => m.items)
  const m = macrosOf(all)
  return { kcal: Math.round(m.kcal), protein: round1(m.protein), carbs: round1(m.carbs), fat: round1(m.fat) }
}

export function shoppingList(plan: MealPlan): ShoppingItem[] {
  const totals = new Map<string, number>()
  for (const d of plan.days) {
    for (const meal of d.meals) {
      for (const it of meal.items) {
        totals.set(it.foodId, (totals.get(it.foodId) ?? 0) + it.servings)
      }
    }
  }
  const items: ShoppingItem[] = [...totals.entries()].map(([foodId, servings]) => {
    const food = FOOD_BY_ID.get(foodId)
    const total = round1(servings)
    const base: ShoppingItem = {
      foodId,
      name: food?.name ?? foodId,
      category: CATEGORY[foodId] ?? 'Pantry',
    }
    if (food?.servingGrams !== undefined) base.grams = Math.round(total * food.servingGrams)
    else base.servings = total
    return base
  })
  return items.sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.name.localeCompare(b.name))
}

export function loadMealPlanState(): MealPlanState {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(MEALPLAN_STORAGE_KEY) : null
    if (!raw) return { plan: null, checked: [] }
    const parsed = JSON.parse(raw) as Partial<MealPlanState>
    const plan = parsed.plan && Array.isArray(parsed.plan.days) ? parsed.plan : null
    const checked = Array.isArray(parsed.checked) ? parsed.checked.filter((c): c is string => typeof c === 'string') : []
    const seed = typeof parsed.seed === 'number' ? parsed.seed : undefined
    return { plan, checked, seed }
  } catch {
    return { plan: null, checked: [] }
  }
}

export function saveMealPlanState(state: MealPlanState): void {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(MEALPLAN_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage can be unavailable (private mode, quota); the plan still works in memory.
  }
}

export function mealPlanFood(foodId: string) {
  return FOOD_BY_ID.get(foodId)
}
