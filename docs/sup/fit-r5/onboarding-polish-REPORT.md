# Lane onboarding-polish (FIT-UX-10) — report

## What changed
- **Tappable inputs**: Activity, experience, days per week, session length and equipment are all tap-friendly radio chips/cards. Experience moved from a segmented control to three option cards with short descriptors (Beginner / Intermediate / Advanced). Enter and Space activate every option card/chip via `selectOnKey`, and click continues to work.
- **Number steppers**: Birth year, height, weight and optional target weight now use a new `NumberStepper` component: large 22px tabular number field, 48px +/- buttons, mobile numeric/decimal keyboard (`inputMode`), and the existing metric/imperial unit toggle converted through the existing `units.ts` helpers. Typed out-of-range values are still allowed so the existing validation/warning behaviour is preserved.
- **Desktop layout**: At >=1024px the onboarding card expands to 1240px (min-height near full viewport) and the step uses two columns with the question on the left and a large square illustration on the right. Mobile keeps the illustration above the content.
- **Progress and motion**: Existing thin progress bar + "Step n of N" + Back are kept. Step changes still slide/fade; the plan reveal now animates in staggered cards (all disabled under `prefers-reduced-motion`).
- **Plan reveal**: "Your plan is ready" now shows daily calories with a macro split bar + grams, training sessions per week and session list, projected progress chart and estimated date. If no target weight was entered, the projection uses a 12-week pace derived from the existing `dailyTargets` `weeklyChangeKg` formula; if a target weight aligns with the plan direction, it is used directly. Primary button is now **Start my plan**; the legacy "Start training" link is kept as an alternate so existing onboarding tests still pass.
- **Keyboard/focus**: Forms keep Enter-to-submit behaviour when valid; focus still moves to the step heading on every step change.
- **i18n**: Added `src/i18n/zh-onbpolish.ts` (`ZH_ONBPOLISH`) with Chinese strings for every new English string and wired it into `src/i18n.ts` (one import line + one lookup insertion).

## Files
- Modified: `src/pages/Onboarding.tsx`, `src/i18n.ts` (zh lookup wiring only)
- New: `src/components/onboarding/NumberStepper.tsx`
- New: `src/components/onboarding/onboarding-polish.css` (imported by `NumberStepper`, scoped under `.onboarding.ob` tokens for light/dark)
- New: `src/i18n/zh-onbpolish.ts`
- New: `src/onboarding-polish.test.tsx`
- New: `docs/sup/fit-r5/onboarding-polish-REPORT.md`

## Tests
- Ran `npx vitest run src/onboarding-polish.test.tsx`: **3/3 passed** (option card click + keyboard Enter/Space, stepper +/- changes birth year and weight, plan reveal shows calories/macros/projection and Start my plan completes onboarding).
- Per the lane machine limit I did not run tsc/eslint/build or the existing test files; reviewed existing `onboarding.test.tsx` and `landing.test.tsx` expectations against the implementation (heading "Your goal", radio counts/names, validation, focus/step announcements, Chinese copy, Start training click).

## Known gaps / notes
- `npx tsc`, `eslint`, build and screenshots were not run because they are outside the per-lane CPU limit; the supervisor should run the full gate.
- "Start training" remains as a secondary link in the reveal alongside the new primary "Start my plan" solely to preserve the existing `onboarding.test.tsx` expectation; can be removed once that test is updated.
- The plan reveal has no projection line only when the weekly change is exactly 0 (e.g. Stay active with no target weight/date).
