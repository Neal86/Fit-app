import type { CustomFood } from '../types'

/**
 * Generic food database: ~7,200 foods from USDA FoodData Central SR Legacy (public domain, CC0).
 * It lives in public/data/usda-foods.json (built by supervise/okifit/fooddb/build.py) and is fetched
 * only when someone searches past the built-in library, so it never weighs on first load.
 * Values are per 100 g; each row also carries USDA's first household portion.
 */
export const FOOD_DB_URL = '/data/usda-foods.json'
export const FOOD_DB_PREFIX = 'usda-'
export const FOOD_DB_SOURCE = 'USDA FoodData Central'

/** [id, name, categoryIndex, kcal, protein, carbs, fat, fiber, sugar, sodiumMg, portionLabel, portionGrams] */
export type FoodDbRow = [number, string, number, number, number, number, number, number, number, number, string, number]
export type FoodDb = { categories: string[]; rows: FoodDbRow[]; lower: string[] }

let cache: FoodDb | null = null
let pending: Promise<FoodDb> | null = null

export function parseFoodDb(data: { meta: { categories: string[] }; rows: FoodDbRow[] }): FoodDb {
  return { categories: data.meta.categories, rows: data.rows, lower: data.rows.map((r) => r[1].toLowerCase()) }
}

export function loadFoodDb(fetcher: typeof fetch = fetch): Promise<FoodDb> {
  if (cache) return Promise.resolve(cache)
  if (!pending) {
    pending = fetcher(FOOD_DB_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`food database ${res.status}`)
        return res.json() as Promise<{ meta: { categories: string[] }; rows: FoodDbRow[] }>
      })
      .then((data) => (cache = parseFoodDb(data)))
      .catch((err) => {
        pending = null
        throw err
      })
  }
  return pending
}

/** Chinese / Spanish names for the most common rows (id -> name), one small file per language. */
export type FoodNames = Record<string, string>
const namesCache = new Map<string, Promise<FoodNames>>()
export const foodNamesUrl = (lang: string) => `/data/usda-names-${lang}.json`

/** Never rejects: without the names file the search simply stays English. */
export function loadFoodNames(lang: string, fetcher: typeof fetch = fetch): Promise<FoodNames> {
  if (lang !== 'zh' && lang !== 'es') return Promise.resolve({})
  let p = namesCache.get(lang)
  if (!p) {
    p = fetcher(foodNamesUrl(lang))
      .then((res) => (res.ok ? (res.json() as Promise<FoodNames>) : {}))
      .catch(() => { namesCache.delete(lang); return {} })
    namesCache.set(lang, p)
  }
  return p
}

/** For tests. */
export function resetFoodDb() { cache = null; pending = null; namesCache.clear() }

const round1 = (n: number) => Math.round(n * 10) / 10

/** One row as a library food: one USDA household portion per serving (100 g when USDA lists none). */
export function rowToFood(r: FoodDbRow, localName?: string): CustomFood {
  const grams = r[11] > 0 ? r[11] : 100
  const k = grams / 100
  return {
    id: FOOD_DB_PREFIX + r[0],
    name: localName || r[1],
    servingLabel: r[10] || '100 g',
    servingGrams: grams,
    kcal: Math.round(r[3] * k),
    protein: round1(r[4] * k),
    carbs: round1(r[5] * k),
    fat: round1(r[6] * k),
  }
}

// Qualifiers that usually mark the less useful variant when a plain one exists.
const NOISY = /\b(babyfood|imported|commercial|canned|dehydrated|frozen|prepared from recipe|unprepared|with salt|nfs)\b/

/**
 * Every query word must appear in the name. Ranking: the first comma part (the food itself) matching beats a
 * match deep in the qualifiers, then fewer noisy qualifiers, then shorter names.
 */
export function searchFoodDb(db: FoodDb, query: string, limit = 25, names: FoodNames = {}): CustomFood[] {
  const words = query.trim().toLowerCase().split(/[\s,]+/).filter(Boolean)
  if (!words.length || words.join('').length < 2) return []
  const hits: { i: number; score: number }[] = []
  for (let i = 0; i < db.rows.length; i++) {
    const local = names[db.rows[i][0]]?.toLowerCase()
    const name = db.lower[i]
    if (local && words.every((w) => local.includes(w))) {
      // A match on the user's own language ranks with the best English matches.
      hits.push({ i, score: local.length / 60 })
      continue
    }
    if (!words.every((w) => name.includes(w))) continue
    const head = name.split(',')[0]
    let score = 0
    if (!words.every((w) => head.includes(w))) score += head.includes(words[0]) ? 2 : 6
    if (!name.startsWith(words[0])) score += 1
    if (NOISY.test(name)) score += 2
    score += name.length / 60
    hits.push({ i, score })
  }
  hits.sort((a, b) => a.score - b.score)
  return hits.slice(0, limit).map((h) => rowToFood(db.rows[h.i], names[db.rows[h.i][0]]))
}
