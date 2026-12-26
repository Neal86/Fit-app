# Lane train-progress (FIT-UX-09)
Goal: the Train and Progress pages must match or beat Fitbod (train) and MyFitnessPal / Noom (progress charts) on mobile 390px and desktop 1440px, light and dark.

Owned existing files (only these may be edited): src/pages/Train.tsx, src/pages/Progress.tsx, src/components/train/*, src/components/progress/*, src/components/MuscleMap* (if present), src/i18n.ts (only the two-line zh wiring described in RULES).
New files allowed: src/components/train/* , src/components/progress/* (new), src/i18n/zh-trainprog.ts (export const ZH_TRAINPROG), src/train-progress.test.tsx.

Requirements
1. Train mobile order: today's session card (title, duration, exercise count, big Start button) must be the FIRST card, above the fold at 390x844; then the week strip; then the muscle freshness card.
2. Muscle freshness for new users (no logged sets): do not show a grid of "No data". Show a compact empty card with the body map in neutral color, one line "Log your first workout to see muscle recovery" and a Start button. With data, keep the existing view.
3. Exercise rows in today's session: thumbnail/icon per muscle group, sets x reps, a quick check/log affordance (existing log action), consistent 44px tap targets.
4. Progress weight chart: y-axis domain padded (min-2, max+2 in display units, nice ticks) so the line is not squeezed; goal line labelled "Goal {value}" at the right edge; projection drawn dashed and labelled "Projected" separately (no combined "Goal ... Projected" label); legend under the chart.
5. Range tabs keep working; tooltips/values readable in dark mode; contrast >= 4.5:1, focus rings, keyboard reachable tabs.
6. zh strings for every new English string in src/i18n/zh-trainprog.ts.
7. Tests in src/train-progress.test.tsx: session card renders before muscle card; empty muscle state for a new user; chart labels Goal and Projected are separate. Existing tests must keep passing (do not run them yourself beyond what RULES allow).
