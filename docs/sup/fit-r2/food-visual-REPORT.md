# food-visual (FIT-UX-04) report

## What changed
- Rebuilt the Nutrition page visual hierarchy around a new hero card: daily calorie budget, large remaining-calorie number with an SVG ring, eaten / goal / burned stats, calories remaining or over copy, empty-day friendly copy with rings at zero, day-type chip and the existing "How targets are set" explainer.
- Added three accessible macro rings (protein / carbs / fat) with distinct colours plus visible text labels, grams eaten / goal, percent and "left / goal met" copy.
- Added the fast-log row near the top: Search, barcode Scan (only when the browser/native scanner is supported), Photo (only when AI vision is enabled), Quick add with one-tap frequent foods, and Copy yesterday (only when yesterday has food; disabled while the day already has entries).
- Reworked meals into cards with a meal icon, total kcal + macro summary, item rows (name, portion, kcal, colour-dotted P/C/F mini-line, AI tag), remove with existing undo, save-as-meal, copy-from-yesterday, and a `+ Add` button that opens the existing `AddFood` flow preselected to that meal.
- Restyled water to match, added sync error banner with retry, loading skeleton and empty meal copy, scoped dark-mode tokens following the app's `data-theme=dark` mechanism, visible focus styles, 44px touch targets, 320px-safe wrapping and reduced-motion rules (ring and skeleton animation off).
- Polished `AddFood`: sticky search field with clear button, recent & frequent foods ranked by frequency then recency and listed before the full library, recent matches when searching, larger 48px result rows, saved meals / batch mode / barcode / manual / AI / photo behaviour preserved, portion stepper with 44px buttons, and a clear kcal + macro preview before saving (also used for barcode portions).
- Added zh translations in `src/i18n/zh-food.ts` and wired them into `translate()` with the minimal two-line edit.

## Files
- Modified: `src/pages/Nutrition.tsx`, `src/components/AddFood.tsx`, `src/i18n.ts`
- New: `src/components/nutrition/Rings.tsx`, `FoodHero.tsx`, `FastLog.tsx`, `MealCard.tsx`, `WaterCard.tsx`, `FoodSkeleton.tsx`, `FoodArt.tsx`, `src/food-visual.css`, `src/i18n/zh-food.ts`, `src/food-visual.test.tsx`

## Tests
- `npx vitest run src/food-visual.test.tsx` — 6/6 passing:
  - hero shows remaining kcal, burned kcal and macro labels
  - empty day shows friendly copy with all rings at zero
  - meal `+ Add` opens the add-food dialog preselected to Lunch and logs a library food to Lunch
  - fast-log Quick add logs a frequent food from the page in two taps
  - add-food lists Recent before Foods, portion stepper updates the macro preview and saved values
  - zh lookup returns the new Chinese strings

## Known gaps
- Per the lane machine limit I did not run the full lint, type-check, build, or screenshot suites; only the lane test file was run.
- The store is synchronous, so the loading skeleton is shown for a single initial tick rather than while waiting on a network fetch.
- Error state on this page covers sync errors (`syncStatus === 'error'`) with retry; AddFood keeps its existing per-method error messages.
- Scan is shown when `canScan()` reports a camera/native scanner; Photo is shown only when AI vision is enabled, so those buttons are hidden in unsupported environments as required.
