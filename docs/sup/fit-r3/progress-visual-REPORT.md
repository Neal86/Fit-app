# progress-visual (FIT-UX-05) report

## What changed
- Rebuilt the Progress page around a hero weight card:
  - Inline SVG smooth weight line with animated draw-in (`stroke-dashoffset`, 600ms, UI-SPEC ease), weigh-in dots, dashed goal line with label, start/current/goal values and a signed change-since-start with arrow icon + color.
  - Keyboard-accessible `1W / 1M / 3M / All` tablist (roving tab index, arrow/Home/End keys) and visually hidden text summaries.
  - Sparse/empty state (`< 2` weigh-ins in range): clearly labelled **Example projection** ghost curve from current weight toward the goal using the plan's weekly rate from `dailyTargets(profile).weeklyChangeKg`, plus the primary **Log today's weight** CTA wired to the existing store update (dedupes today's weigh-in and updates profile weight). Logged weigh-ins list and delete action remain reachable.
  - Optional `loading` state renders `ChartSkeleton` (shimmer, `aria-busy`).
- Added secondary cards derived read-only from the store:
  - Weekly workouts: last 8 weeks bar chart with per-week labels and accessible summary; empty state.
  - Calorie adherence: 7 day dots for the current week, using `dayTargets` per day and a ±max(100 kcal, 10%) tolerance, with icons/shapes in addition to color and status labels; empty state.
  - Streak: current streak from `streak(state)`; empty state.
  - Personal records: top 3 lifts from `personalRecords` with e1RM/date; empty state.
- Restyled existing `Measurements` and `BodyComparison` as cards (same behavior and copy) and kept `GoalCards`, `MuscleMap`, stats and workout history reachable on the page.
- Added `src/progress-visual.css` using UI-SPEC light/dark tokens through the app's `:root[data-theme=dark]` mechanism, focus rings, 44px controls, reduced-motion rules (`html[data-motion=reduced]` and `prefers-reduced-motion`), 2-column layout at `>= 1024px`, and 320px-safe layouts.
- Added Chinese translations for every new string in `src/i18n/zh-progress.ts` and wired `ZH_PROGRESS` into `translate()` in `src/i18n.ts`.

## Files
- Edited: `src/pages/Progress.tsx`, `src/components/Measurements.tsx`, `src/components/BodyComparison.tsx`, `src/i18n.ts`
- Added: `src/components/progress/WeightChart.tsx`, `WeeklyWorkouts.tsx`, `CalorieAdherence.tsx`, `StreakCard.tsx`, `PersonalRecordsCard.tsx`, `ChartSkeleton.tsx`, `SmallEmpty.tsx`, `src/progress-visual.css`, `src/i18n/zh-progress.ts`, `src/progress-visual.test.tsx`, `docs/sup/fit-r3/progress-visual-REPORT.md`

## Verification
- Ran `npx vitest run src/progress-visual.test.tsx`: **7 tests passed** covering chart with data, `< 2` weigh-in ghost/example state + CTA logging, zero weigh-in state, range tab switching + keyboard navigation, secondary-card empty states, derived secondary data (weekly bars, adherence dots, streak, top 3 PRs), and the chart skeleton.
- Per lane rules I did NOT run tsc, eslint, build, dev server or other heavy commands.

## Known gaps / notes
- Progress data is local/synchronous, so the page renders the real chart immediately; `ChartSkeleton` is implemented and exposed through `WeightChart`'s `loading` prop rather than gating initial render (avoids a blank/delayed first paint).
- `Measurements` and `BodyComparison` keep their pre-existing inline zh/en ternaries (no new English strings added); their visual restyle is CSS + wrapper classes.
- Existing `zh.ts` already covers unchanged Progress strings; new strings live in `ZH_PROGRESS` and are appended to the zh lookup chain.
