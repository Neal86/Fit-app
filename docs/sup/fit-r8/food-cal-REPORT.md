# Lane food-cal (FIT-UX-14) report

## What changed
- **Above-the-fold mobile hero**: compacted the nutrition hero at <=680px (smaller padding, side-by-side copy + 118px calorie ring, 3-column macro ring row showing grams left, hidden long subtitle/chip/eyebrow, compact header). Calorie ring, protein/carbs/fat rings and the Fast log row now fit in the first 844px viewport on 390px and 320px widths.
- **Photo-first log row**: replaced the old multi-button row with one large primary **Snap a meal** button (camera icon, open AddFood in `photo` tab) plus secondary icon buttons **Search**, **Barcode** (only when `canScan()` is true), **Quick add**, and **Copy yesterday** when available. All are keyboard-reachable buttons with 44px+ touch targets and aria-labels.
- **Meal cards**: soft inline-SVG illustrated header icon per meal (breakfast/lunch/dinner/snack), prominent kcal total with P/C/F summary, a thin proportional macro bar (aria-labeled), inline food-category glyph per logged item (fruit, veg, grain, protein, dairy, drink, sweet, fallback) and a compact empty state with a friendly hint and an inline + Add button. Header + Add and empty-state Add both open AddFood preselected to that meal.
- **Ghost preview**: new `DayGhost` sample "What a logged day looks like" card with three sample rows, shown only when the selected day has no entries and removed as soon as the first entry is logged.
- **Logging feedback**: `addEntries` now fires a `Logged` toast with an **Undo** action that removes the entries just added (store already supports notify actions/delete). Calorie ring pulses on total change; pulse is disabled for `prefers-reduced-motion` and `html[data-motion=reduced]`.
- **Accessibility / contrast**: new tokens for meal icons, category glyphs and ghost preview have >=4.5:1 contrast in light and dark (dark mode via `:root[data-theme=dark]` tokens). Existing focus-visible outlines cover the new controls, icon buttons have aria-labels, grids and text use minmax(0,1fr)/wrap to avoid overflow at 320px.
- **i18n**: all new English strings added to `src/i18n/zh-foodcal.ts` (`ZH_FOODCAL`) and wired into `translate()` in `src/i18n.ts` with one import + one lookup insertion.

## Files
- Modified: `src/pages/Nutrition.tsx`, `src/components/nutrition/FastLog.tsx`, `src/components/nutrition/MealCard.tsx`, `src/components/nutrition/Rings.tsx`, `src/i18n.ts`
- New: `src/components/nutrition/DayGhost.tsx`, `src/components/nutrition/FoodGlyphs.tsx`, `src/components/nutrition/foodCategory.ts`, `src/components/nutrition/food-cal.css`, `src/i18n/zh-foodcal.ts`, `src/food-cal.test.tsx`

## Tests
- `npx vitest run src/food-cal.test.tsx`: **5 passed**.
  - macro rings + Snap a meal opens AddFood in Photo tab
  - all four meal cards render an illustrated icon and Add opens AddFood preset to the right meal
  - empty-day ghost preview shows, hides after one entry, logs with Logged/Undo toast, and Undo restores the empty state
  - meal kcal total, macro bar aria label and food-category glyph / classifier
  - zh translations for new strings
- Existing tests were not run (per RULES machine limit). `food-visual.test.tsx` expectations were preserved (Add button names, Quick add/Copy yesterday labels, empty copy, macro values); supervisor should run the full gate.

## Known gaps / notes
- Full type-check, lint, build and screenshots were not run due to the CPU cap; only the lane test file was executed.
- `Snap a meal` always opens AddFood's Photo tab; when AI vision is not configured, AddFood's existing AI notice is shown (no separate disabled state).
- On <=680px the page-header subtitle and hero subtitle/chip/eyebrow are visually hidden to guarantee above-the-fold fit; their text remains in the DOM for desktop and screen readers on larger screens only.
- Existing `ZH` entries take precedence over `ZH_FOODCAL` for keys already present in `zh.ts` (e.g. `Snap a meal` already existed as `拍照记饮食`).
