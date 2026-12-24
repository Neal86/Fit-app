# Lane exercise-visual (FIT-UX-12) — Report

## What changed
- Added `ExerciseThumb`: hand-written inline SVG pictograms for every movement family (squat, hinge, lunge, push, overhead, pull, pull-up, curl, triceps, core, calves, cardio, mobility and a fallback), each drawn as a stylised figure on a soft rounded tile tinted by primary muscle group, with light/dark tone tokens and `role="img"` + `aria-label` set to the exercise name.
- Added keyword/id mapping for every exercise in `EXERCISE_INFO` to a movement family and muscle tint group; unknown ids fall back to the intentional neutral pose.
- Train session rows (`SessionCard`) now show a 52px movement thumbnail (48px at <=360px), exercise name, sets × reps, primary muscle chips and rest/last info. Existing accessible target-muscle map is kept visually hidden for assistive tech.
- Train search/plan cards now render 48px thumbnails, exercise name, sets × reps and primary muscle chips per exercise row.
- Added lightweight `ExerciseDetailSheet` bottom sheet (centered dialog on desktop): large 108px thumbnail, `CompactMuscleMap` target-muscle highlight, category + muscle chips, Sets/Reps/Rest stats, 3 numbered form cues + key cue, demo link and safety note. Used from Train rows and WorkoutSession exercise rows; WorkoutSession rows also show thumbnails.
- Added zh translations for all new strings in `src/i18n/zh-exvisual.ts`, wired into `src/i18n.ts`.

## Files
New:
- `src/components/exercise/exerciseVisual.ts`
- `src/components/exercise/ExerciseThumb.tsx`
- `src/components/exercise/ExerciseDetailSheet.tsx`
- `src/components/exercise/exercise-visual.css`
- `src/i18n/zh-exvisual.ts`
- `src/exercise-visual.test.tsx`
- `docs/sup/fit-r7/exercise-visual-REPORT.md`

Edited:
- `src/pages/Train.tsx`
- `src/pages/WorkoutSession.tsx`
- `src/components/train/SessionCard.tsx`
- `src/components/train/train-progress.css`
- `src/i18n.ts` (import line + `ZH_EXVISUAL` in translate lookup only)

## Tests
`npx vitest run src/exercise-visual.test.tsx` — 6 passed (mapping for all 44 `EXERCISE_INFO` ids + unknown fallback, session row thumbnails, plan-list thumbnails/chips, detail sheet open/close/cues, zh detail sheet).

## Notes / known gaps
- Per lane rules, only the lane test file was run; full type-check/lint/test suite/build were left to the supervisor.
- Existing e2e selectors are preserved: `.workout-card .ex-link` still opens a `.modal` sheet with `.modal-head .icon-button` close.
- Contrast uses dedicated light/dark `--ev-*` tokens (light text >= 4.5:1 on tile/tint/surface); reduced motion disables transitions/animations; 320px layout wraps with no fixed-width overflow.
