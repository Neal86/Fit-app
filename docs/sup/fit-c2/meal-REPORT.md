# Lane meal report (FIT-PEER-08)

## Files changed
- src/lib/mealPlan.ts (new): generateMealPlan/regenerateMeal/shoppingList/planDayTotals + localStorage state helpers (key okifit-mealplan-v1).
- src/components/MealPlanSheet.tsx (new): modal with Plan/Shopping list tabs, day chips, log/swap/new plan, copy list, checked persistence.
- src/meal-plan.css (new): mobile-first sheet styles using fv/app CSS variables, dark-mode safe.
- src/pages/Nutrition.tsx: Meal plan button after FastLog + conditional MealPlanSheet.
- src/i18n/zh-mealplan.ts (new), src/i18n/es/mealplan.json (new), wired in src/i18n.ts and src/i18n/es.ts.
- src/mealplan.test.ts (new), src/mealplan-ui.test.tsx (new).

## Checks
- `npx vitest run src/mealplan.test.ts`: 5 passed.
- `npx vitest run src/mealplan-ui.test.tsx`: 3 passed.
- `npx tsc -p tsconfig.app.json --noEmit`: clean.

## Notes / open questions
- Shopping list sorts categories in Protein, Grains, Produce, Dairy, Pantry order then name; items without servingGrams fall back to `servings`.
- Spanish food names use existing ES_FOODS map; zh uses food.zh when present.
- Swap picks the next seed and avoids same/previous day main proteins; checked items persist across swaps but reset on New plan.
