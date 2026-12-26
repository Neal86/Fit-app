# Lane dashboard-train report (FIT-UX-06)

## What changed

### Today (`src/pages/Dashboard.tsx`)
- Rebuilt the top of Today around a new calorie/macro ring hero:
  - Large SVG ring showing calories remaining with eaten / goal / burned stats; progress = eaten / (goal + burned), over-target state uses the error token.
  - Three smaller SVG rings for protein, carbs and fat with grams left, eaten/target values and per-macro aria labels.
  - Every ring links to the existing `/nutrition` route.
  - Ring fills animate 600ms on mount via CSS keyframes; `html[data-motion=reduced]` and `prefers-reduced-motion` render them instantly.
  - Read-only values come from existing `useStore`, `dayTargets` and `dayTotals`; no new persisted state.
- New today workout card: exercise count, estimated minutes/kcal, target-muscle chips from `musclesFor`, and a big `Start workout` link to the existing `/train/:id` route. Completed-today sessions show a checkmark + done state and link to the existing summary. No-plan state teaches with a `Build a plan` CTA.
- Quick actions row: Log meal (`/nutrition`), Log weight (opens shared inline weigh-in form), Ask coach (`/coach`), all >=44px targets.
- Kept and restyled: greeting/date/streak header, goal achievement banner, email/resume banners, ReadinessCard, DailyActions (inside the existing collapsible adjust panel), week strip + weekly progress, Coach says insights, weight goal + sparkline + weigh form trigger, water chip, getting-started checklist, Pro banner.
- Added a skeleton component (`TodaySkeleton`) used as a defensive loading fallback when store state is absent.
- 2-column layout at >=1024px (`dt-today-grid`), single column below.

### Train (`src/pages/Train.tsx`)
- Added a Mon-Sun week strip showing planned / done / rest days with today and selected states; selecting a day updates the session card.
- Selected day card shows planned sessions with exercise rows, Start workout primary CTA, completed state/link to summary, rest-day teaching state with a jump to the next planned day, and a no-plan empty state with a Generate starter plan CTA.
- Each exercise row shows:
  - compact front/back muscle highlight built by reusing the new `CompactMuscleMap` exported from `MuscleMap.tsx`,
  - sets x reps and rest,
  - last-time weight/reps derived from logged sessions,
  - a Swap action (for equipment/level-compatible replacements, persisted through existing `update`) and the existing Edit workout modal stays reachable.
- Added a compact front/back `MuscleRecoveryMap` at the top/right: per-muscle freshness (Fresh / Recovering / Needs rest / No data) derived from recent logged sessions, neutral when there is no data, with a legend and accessible per-muscle summary.
- Kept search, Regenerate, AI plan dialog, ExerciseGuide, and EditWorkout/delete flows. Search results use the existing workout cards, restyled for the new tokens.
- 2-column layout at >=1024px (week/session main + sticky recovery side panel), single column below with the recovery map shown above the week strip.

### Shared / restyle
- `src/components/MuscleMap.tsx`: extracted shared body paths and added `CompactMuscleMap`; full `MuscleMap` panel behavior unchanged for Progress, with token-aware class names.
- `src/components/DailyActions.tsx`: added `dt-actions` / `dt-action-grid` hooks for the UI-SPEC restyle (all copy/actions unchanged).
- `src/components/GoalCards.tsx`: added `dt-goals` / `dt-goal-form` hooks for the UI-SPEC restyle (all behavior unchanged).
- `src/i18n.ts`: one import line for `ZH_TODAY` and zh lookup now `ZH[text] ?? ZH_TODAY[text] ?? ZH_LANDING[text] ?? ZH_ONBOARDING[text] ?? text`.
- New CSS in `src/dashboard-train.css`: UI-SPEC light/dark tokens on `:root` / `:root[data-theme=dark]`, component styles, 320px safety, focus-visible outlines, motion + reduced-motion rules. Imported only from my own components/pages.

## Files
Modified (owned existing files only):
- `src/pages/Dashboard.tsx`
- `src/pages/Train.tsx`
- `src/components/DailyActions.tsx`
- `src/components/GoalCards.tsx`
- `src/components/MuscleMap.tsx`
- `src/i18n.ts` (two-line wiring only)

New:
- `src/components/today/MacroRings.tsx`
- `src/components/today/TodayWorkoutCard.tsx`
- `src/components/today/QuickActions.tsx`
- `src/components/today/TodaySkeleton.tsx`
- `src/components/train/WeekStrip.tsx`
- `src/components/train/MuscleRecoveryMap.tsx`
- `src/components/train/freshness.ts`
- `src/components/train/SessionCard.tsx`
- `src/components/train/SwapExerciseDialog.tsx`
- `src/dashboard-train.css`
- `src/i18n/zh-today.ts`
- `src/dashboard-train.test.tsx`
- `docs/sup/fit-r3/dashboard-train-REPORT.md`

## Tests
- Ran only my test file: `npx vitest run src/dashboard-train.test.tsx` -> 7 tests passed (3 runs total while stabilizing the test / final layout; ~2.7-3.0s each).
- Coverage in `src/dashboard-train.test.tsx`:
  - rings render values + exact aria labels (`1,240 of ... calories eaten`, macro labels) and link to `/nutrition`,
  - Today workout card shows `Start workout` link, target-muscle group and quick actions,
  - no-plan empty state teaches + `Build a plan` CTA,
  - Chinese copy for new Today/Train strings,
  - week strip renders 7 day buttons with planned/rest states,
  - compact freshness map renders, exercise rows show compact muscle maps, `Last:` values and Swap buttons,
  - Edit workout action reachable from selected session.
- New strings were diff-checked against `zh-today.ts` + `zh.ts`; all new English `t()` keys have zh translations.

## Not run / known gaps
- Per the machine-limit rules I did not run lint, `tsc -b`, full vitest suite, build, dev server or screenshots. Type-safety/ESLint/visual checks are left to the supervisor; code was reviewed manually for unused imports/vars and hook rules.
- `TodaySkeleton` is a defensive fallback for missing state; the store currently loads synchronously from local storage, so in normal app operation users rarely see it. Forcing a timed skeleton would flash on every mount and could regress existing synchronous tests.
- At 320px the 7-column week strip buttons are ~40px wide (78px tall) so all 7 days fit without horizontal overflow; they cannot be 44px wide each at 320px.
- Train search switches the main area to matching session cards (the recovery map and week strip context remain visible) rather than filtering within the selected day.
- GoalCards remains on the existing Progress page; it was restyled via `dt-goals` tokens but not moved onto Today.
