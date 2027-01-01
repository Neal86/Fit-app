# Lane pay report (FIT-INV-PAY)

Files: `src/pay-states.test.tsx` (new, only file changed).

| Screen | States covered |
| --- | --- |
| UpgradeSheet | reason text shown, all PRO_FEATURES titles listed, 'Not now' closes, 'See Pro plans' links /pro and closes |
| PlanPicker | yearly/monthly selection switches selected radio + visible price/CTA, yearly Save % equals discount computed from displayed prices |
| NativePro | loading ("Loading store prices…"), loaded offers, load error alert, purchase failure alert, Restore purchases action present |
| Meal plan Pro gate | free user gets upgrade sheet with reason (no plan, nothing saved); Pro user gets plan sheet |

- Tests: `npx vitest run src/pay-states.test.tsx` -> 1 file, 9 tests passed.
- Types: `npx tsc -p tsconfig.app.json --noEmit` -> clean.
- Todos/bugs: none. Duplicates avoided: paywall-proof (plan keyboard/compare table), mealplan-ui (plan create/log/shop); not repeated.
- Note: UpgradeSheet is mounted in test harness on showUpgrade, mirroring store.tsx:251.
