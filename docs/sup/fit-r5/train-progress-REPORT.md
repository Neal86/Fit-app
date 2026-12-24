# Lane train-progress (FIT-UX-09) report

## What changed

### Train (mobile-first order, empty freshness, exercise rows)
- Reordered Train content so the selected/today day panel (session card) comes first, followed by the week strip, then the muscle freshness panel. CSS keeps the desktop two-column layout with the week strip above the session on >=1024px and removes the old mobile `order: -1` that pushed freshness to the top.
- Moved the session CTA (big 52px Start workout / View summary + Edit) above the exercise list so title, duration, exercise count and Start are visible in the first 390x844 viewport.
- Added an explicit empty state to `MuscleRecoveryMap` when there are no logged sets/completed exercises: compact card, neutral body map, the single line "Log your first workout to see muscle recovery", and a Start workout link to the next planned session. The existing detailed freshness view is unchanged when data exists.
- Exercise rows now have a muscle thumbnail container, sets x reps, a 44px quick-log link (`Log {exercise}`, or `Completed {exercise}` when done) alongside the existing Swap action, and 44px tap targets. Row grid stacks actions under the info column on narrow phones to avoid 320px overflow.
- Added title/date/weight native SVG tooltips on chart points.

### Progress weight chart
- Y-axis domain is now padded by 2 display units on both sides (`min - 2`, `max + 2`) with nice ticks (`niceTicks`).
- Goal line is labelled `Goal {value}` at the right edge; the dashed projection line is drawn separately and labelled `Projected` (no combined Goal/Projected label). Non-sparse trends reserve a small right-side slice for the dashed projection.
- Added a legend under the chart: Actual (solid), Projected (dashed), Goal (dashed muted).
- Kept range tabs, keyboard arrow/home/end handling, existing test ids and sparse example-projection behavior intact.

### i18n
- Added `src/i18n/zh-trainprog.ts` (`ZH_TRAINPROG`) with Chinese for every new English string: empty freshness line, `Log {name}`, `Completed {name}`, `Actual`, `Projected`, `Goal`, `Chart legend`, `{date}: {weight}`.
- Wired one import line and `ZH_TRAINPROG` into `translate()` in `src/i18n.ts` (inserted after `ZH[text]`, other lanes preserved).

## Files
- Modified: `src/pages/Train.tsx`, `src/components/train/SessionCard.tsx`, `src/components/train/MuscleRecoveryMap.tsx`, `src/components/progress/WeightChart.tsx`, `src/i18n.ts`
- New: `src/components/train/train-progress.css`, `src/components/progress/progress-trainprog.css`, `src/i18n/zh-trainprog.ts`, `src/train-progress.test.tsx`

## Tests
- `npx vitest run src/train-progress.test.tsx`: 8/8 passed (session card before week strip before freshness; empty freshness state and Start action; detailed freshness with data; Chinese empty copy; padded domain + separate Goal/Projected labels + legend; projected-goal case without target weight; range tab keyboard switching; Chinese chart legend).
- After that run the only change was renaming the completed exercise quick-log aria-label to `Completed {name}` (plus its zh entry) to avoid duplicate `View summary` link names for existing tests; no test logic affected.
- Per RULES, lint/typecheck/build were not run (machine CPU cap).

## Known gaps
- No visual screenshots were taken (forbidden under the CPU cap); responsive behavior was implemented with CSS and DOM order checks only.
- The projection in dense trends is a dashed forecast from the latest weigh-in to the goal over a reserved right-side slice rather than a date-modeled future axis; it communicates direction without adding future date ticks.
