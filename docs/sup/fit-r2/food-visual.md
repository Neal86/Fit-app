# Lane food-visual (FIT-UX-04)
Goal: the Nutrition (food log) page must look and feel at least as good as Cal AI and MyFitnessPal: strong visual hierarchy, macro rings, meal cards, fast logging.

Owned existing files (only these may be edited): src/pages/Nutrition.tsx, src/components/AddFood.tsx, src/i18n.ts (only the two-line zh wiring described in RULES).
New files allowed: src/components/nutrition/*, src/food-visual.css, src/i18n/zh-food.ts (export const ZH_FOOD), src/food-visual.test.tsx.

Requirements
1. Hero card at the top: calories remaining as a large number with a ring (eaten vs goal, burned shown if the store has it), plus three smaller rings or bars for protein / carbs / fat (grams eaten / goal, distinct accessible colours with text labels, not colour alone). Empty day = rings at 0 with friendly copy, not a big empty grey circle.
2. Meal sections (Breakfast, Lunch, Dinner, Snacks) as cards: meal total kcal, item rows (name, portion, kcal, macro mini-line), a clear "+ Add" per meal that opens the existing add-food flow preselected to that meal (reuse AddFood; do not change store logic).
3. Fast-log row near the top: Search, Scan/Photo (only if the app already supports it; otherwise hide), Quick add, Copy yesterday (if supported). Logging a common food must take at most 3 taps from this page.
4. AddFood polish: sticky search field, recent/frequent foods first, larger rows (44px), portion stepper, clear macro preview before saving. Keep every existing behaviour and data path.
5. Water and other existing widgets stay, restyled to match.
6. Loading skeleton, empty states, error states; dark mode; contrast >= 4.5:1; focus visible; no overflow at 320px; reduced motion respected (ring animation off).
7. zh strings in src/i18n/zh-food.ts.
8. Tests in src/food-visual.test.tsx: hero shows remaining kcal and macro labels, meal + Add opens add flow for that meal, empty-day copy; existing nutrition tests still pass.
