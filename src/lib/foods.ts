import type { CustomFood } from '../types'

/**
 * Built-in food library, one typical serving each. Values are rounded from USDA
 * FoodData Central reference entries and are estimates.
 */
export const FOODS: CustomFood[] = [
  { id: 'egg', name: 'Egg, whole', servingLabel: '1 large (50 g)', servingGrams: 50, kcal: 72, protein: 6.3, carbs: 0.4, fat: 4.8 },
  { id: 'egg-white', name: 'Egg whites', servingLabel: '3 whites (100 g)', servingGrams: 100, kcal: 52, protein: 10.9, carbs: 0.7, fat: 0.2 },
  { id: 'oats', name: 'Oats, dry', servingLabel: '½ cup (40 g)', servingGrams: 40, kcal: 152, protein: 5.3, carbs: 27, fat: 2.6 },
  { id: 'greek-yogurt', name: 'Greek yogurt, plain nonfat', servingLabel: '170 g cup', servingGrams: 170, kcal: 100, protein: 17, carbs: 6, fat: 0.7 },
  { id: 'milk', name: 'Milk, 2%', servingLabel: '1 cup (244 g)', servingGrams: 244, kcal: 122, protein: 8.1, carbs: 11.7, fat: 4.8 },
  { id: 'soy-milk', name: 'Soy milk, unsweetened', servingLabel: '1 cup (243 g)', servingGrams: 243, kcal: 80, protein: 7, carbs: 4, fat: 4 },
  { id: 'whey', name: 'Whey protein', servingLabel: '1 scoop (30 g)', servingGrams: 30, kcal: 120, protein: 24, carbs: 3, fat: 1.5 },
  { id: 'banana', name: 'Banana', servingLabel: '1 medium (118 g)', servingGrams: 118, kcal: 105, protein: 1.3, carbs: 27, fat: 0.4 },
  { id: 'apple', name: 'Apple', servingLabel: '1 medium (182 g)', servingGrams: 182, kcal: 95, protein: 0.5, carbs: 25, fat: 0.3 },
  { id: 'berries', name: 'Blueberries', servingLabel: '1 cup (148 g)', servingGrams: 148, kcal: 84, protein: 1.1, carbs: 21, fat: 0.5 },
  { id: 'orange', name: 'Orange', servingLabel: '1 medium (131 g)', servingGrams: 131, kcal: 62, protein: 1.2, carbs: 15.4, fat: 0.2 },
  { id: 'chicken-breast', name: 'Chicken breast, cooked', servingLabel: '100 g', servingGrams: 100, kcal: 165, protein: 31, carbs: 0, fat: 3.6 },
  { id: 'chicken-thigh', name: 'Chicken thigh, cooked, skinless', servingLabel: '100 g', servingGrams: 100, kcal: 209, protein: 26, carbs: 0, fat: 10.9 },
  { id: 'beef-lean', name: 'Beef, lean, cooked', servingLabel: '100 g', servingGrams: 100, kcal: 217, protein: 26, carbs: 0, fat: 11.8 },
  { id: 'pork-loin', name: 'Pork loin, cooked', servingLabel: '100 g', servingGrams: 100, kcal: 206, protein: 28.6, carbs: 0, fat: 9.5 },
  { id: 'salmon', name: 'Salmon, cooked', servingLabel: '100 g', servingGrams: 100, kcal: 206, protein: 22, carbs: 0, fat: 12.4 },
  { id: 'tuna', name: 'Tuna, canned in water', servingLabel: '1 can drained (142 g)', servingGrams: 142, kcal: 165, protein: 36, carbs: 0, fat: 1.2 },
  { id: 'shrimp', name: 'Shrimp, cooked', servingLabel: '100 g', servingGrams: 100, kcal: 99, protein: 24, carbs: 0.2, fat: 0.3 },
  { id: 'tofu', name: 'Tofu, firm', servingLabel: '100 g', servingGrams: 100, kcal: 144, protein: 15.6, carbs: 2.8, fat: 8.7 },
  { id: 'lentils', name: 'Lentils, cooked', servingLabel: '1 cup (198 g)', servingGrams: 198, kcal: 230, protein: 17.9, carbs: 39.9, fat: 0.8 },
  { id: 'chickpeas', name: 'Chickpeas, cooked', servingLabel: '1 cup (164 g)', servingGrams: 164, kcal: 269, protein: 14.5, carbs: 45, fat: 4.2 },
  { id: 'white-rice', name: 'White rice, cooked', servingLabel: '1 cup (158 g)', servingGrams: 158, kcal: 205, protein: 4.3, carbs: 44.5, fat: 0.4 },
  { id: 'brown-rice', name: 'Brown rice, cooked', servingLabel: '1 cup (195 g)', servingGrams: 195, kcal: 216, protein: 5, carbs: 44.8, fat: 1.8 },
  { id: 'quinoa', name: 'Quinoa, cooked', servingLabel: '1 cup (185 g)', servingGrams: 185, kcal: 222, protein: 8.1, carbs: 39.4, fat: 3.6 },
  { id: 'pasta', name: 'Pasta, cooked', servingLabel: '1 cup (140 g)', servingGrams: 140, kcal: 221, protein: 8.1, carbs: 43.2, fat: 1.3 },
  { id: 'noodles', name: 'Wheat noodles, cooked', servingLabel: '1 cup (160 g)', servingGrams: 160, kcal: 219, protein: 7.2, carbs: 40, fat: 3.3 },
  { id: 'bread-wholewheat', name: 'Whole-wheat bread', servingLabel: '1 slice (32 g)', servingGrams: 32, kcal: 81, protein: 4, carbs: 13.8, fat: 1.1 },
  { id: 'potato', name: 'Potato, baked', servingLabel: '1 medium (173 g)', servingGrams: 173, kcal: 161, protein: 4.3, carbs: 36.6, fat: 0.2 },
  { id: 'sweet-potato', name: 'Sweet potato, baked', servingLabel: '1 medium (114 g)', servingGrams: 114, kcal: 103, protein: 2.3, carbs: 23.6, fat: 0.2 },
  { id: 'broccoli', name: 'Broccoli, cooked', servingLabel: '1 cup (156 g)', servingGrams: 156, kcal: 55, protein: 3.7, carbs: 11.2, fat: 0.6 },
  { id: 'spinach', name: 'Spinach, raw', servingLabel: '2 cups (60 g)', servingGrams: 60, kcal: 14, protein: 1.7, carbs: 2.2, fat: 0.2 },
  { id: 'salad', name: 'Mixed green salad, no dressing', servingLabel: '1 bowl (150 g)', servingGrams: 150, kcal: 30, protein: 2, carbs: 5.5, fat: 0.3 },
  { id: 'avocado', name: 'Avocado', servingLabel: '½ fruit (100 g)', servingGrams: 100, kcal: 160, protein: 2, carbs: 8.5, fat: 14.7 },
  { id: 'olive-oil', name: 'Olive oil', servingLabel: '1 tbsp (13.5 g)', servingGrams: 13.5, kcal: 119, protein: 0, carbs: 0, fat: 13.5 },
  { id: 'almonds', name: 'Almonds', servingLabel: '28 g handful', servingGrams: 28, kcal: 164, protein: 6, carbs: 6.1, fat: 14.2 },
  { id: 'peanut-butter', name: 'Peanut butter', servingLabel: '2 tbsp (32 g)', servingGrams: 32, kcal: 190, protein: 7, carbs: 7, fat: 16 },
  { id: 'cheese', name: 'Cheddar cheese', servingLabel: '1 slice (28 g)', servingGrams: 28, kcal: 113, protein: 7, carbs: 0.4, fat: 9.3 },
  { id: 'cottage', name: 'Cottage cheese, low-fat', servingLabel: '½ cup (113 g)', servingGrams: 113, kcal: 81, protein: 14, carbs: 3.1, fat: 1.2 },
  { id: 'dark-chocolate', name: 'Dark chocolate 70%', servingLabel: '2 squares (20 g)', servingGrams: 20, kcal: 120, protein: 1.6, carbs: 9, fat: 8.5 },
  { id: 'coffee-latte', name: 'Latte, whole milk', servingLabel: '12 oz', kcal: 180, protein: 10, carbs: 15, fat: 9 },
  { id: 'cola', name: 'Cola', servingLabel: '1 can (355 ml)', kcal: 140, protein: 0, carbs: 39, fat: 0 },
  { id: 'beer', name: 'Beer, regular', servingLabel: '1 can (355 ml)', kcal: 153, protein: 1.6, carbs: 12.6, fat: 0 },
  { id: 'pizza', name: 'Pizza, cheese', servingLabel: '1 slice (107 g)', servingGrams: 107, kcal: 285, protein: 12.2, carbs: 35.7, fat: 10.4 },
  { id: 'burger', name: 'Hamburger, single patty', servingLabel: '1 burger', kcal: 354, protein: 20, carbs: 29, fat: 17 },
  { id: 'fries', name: 'French fries', servingLabel: 'medium (117 g)', servingGrams: 117, kcal: 365, protein: 4, carbs: 48, fat: 17 },
  { id: 'fried-rice', name: 'Fried rice', servingLabel: '1 cup (137 g)', servingGrams: 137, kcal: 238, protein: 5.5, carbs: 44.6, fat: 4.1 },
  { id: 'dumplings', name: 'Pork dumplings, steamed', servingLabel: '6 pieces (~150 g)', servingGrams: 150, kcal: 330, protein: 14, carbs: 36, fat: 14 },
  { id: 'beef-noodle-soup', name: 'Beef noodle soup', servingLabel: '1 bowl (~600 g)', servingGrams: 600, kcal: 560, protein: 30, carbs: 70, fat: 16 },
  { id: 'sushi', name: 'Salmon nigiri', servingLabel: '2 pieces', kcal: 140, protein: 8, carbs: 20, fat: 3 },
  { id: 'burrito', name: 'Chicken burrito', servingLabel: '1 burrito', kcal: 650, protein: 38, carbs: 72, fat: 22 },
]

export function searchFoods(query: string, custom: CustomFood[] = []) {
  const q = query.trim().toLowerCase()
  const all = [...custom, ...FOODS]
  if (!q) return all.slice(0, 20)
  const words = q.split(/\s+/)
  return all.filter((f) => words.every((w) => f.name.toLowerCase().includes(w))).slice(0, 30)
}
