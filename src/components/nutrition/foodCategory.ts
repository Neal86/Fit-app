export type FoodCategory = 'fruit' | 'veg' | 'grain' | 'protein' | 'dairy' | 'drink' | 'sweet' | 'fallback'

const RULES: [FoodCategory, RegExp][] = [
  ['fruit', /banana|apple|berry|berries|blueberr|strawberr|orange|mango|grape|avocado|lemon|peach|pear|kiwi|melon|pineapple|cherry|fruit/],
  ['veg', /broccoli|spinach|salad|lettuce|kale|carrot|tomato|cucumber|pepper|onion|mushroom|zucchini|cabbage|cauli|green bean|peas|veg/],
  ['grain', /rice|oats|oatmeal|bread|pasta|noodle|quinoa|tortilla|cereal|granola|bagel|potato|corn|flour|bun|couscous|wrap/],
  ['protein', /chicken|beef|pork|salmon|tuna|shrimp|fish|egg|tofu|lentil|chickpea|bean|turkey|lamb|steak|meat|whey|protein|bacon|sausage|ham|paneer/],
  ['dairy', /yogurt|yoghurt|cheese|milk|cottage|cream|butter|kefir/],
  ['sweet', /chocolate|cookie|cake|candy|sweet|dessert|ice cream|brownie|donut|doughnut|pie|honey|syrup|sugar|pastry|muffin/],
  ['drink', /\bcoffee\b|\btea\b|\blatte\b|\bcola\b|\bsoda\b|\bjuice\b|\bwater\b|\bbeer\b|\bwine\b|smoothie|espresso|mocha|cappuccino|shake|\bdrink\b/],
]

/** Guesses a food group from the logged name for the row glyph. */
export function foodCategory(name: string): FoodCategory {
  const text = name.toLowerCase()
  for (const [category, pattern] of RULES) if (pattern.test(text)) return category
  return 'fallback'
}
