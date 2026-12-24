# Lane train-motion (FIT-UX-15) report

## What changed
- Added `ExerciseDemo` (`src/components/exercise/ExerciseDemo.tsx`): hand-written inline SVG form demo for every movement family in `exerciseVisual.ts` (14 families), each with two drawn poses (start/end) cross-animated with CSS keyframes (`evDemoStart` / `evDemoEnd`, 1.6–2.4 s, `ease-in-out`, infinite loop, transform on the pose groups). The SVG reuses the muscle-group tint tokens (`ev-tone--*`), so light and dark themes keep contrast.
- Play/pause control with `aria-pressed` is built into the demo (`Pause demo` / `Play demo`). Under `prefers-reduced-motion` (media query or `html[data-motion=reduced]`) the demo renders a single static end pose and a `Step through demo` button that toggles start/end poses on tap; CSS also disables the keyframes under the media query.
- `src/components/exercise/demoData.ts`: per-family secondary muscles, two common mistakes per family, and per-family loop durations.
- `ExerciseDetailSheet.tsx`: large `ExerciseDemo` at the top of the sheet, existing compact muscle map kept, primary and secondary muscle chips (with category chip), numbered form cues + key cue, a "Common mistakes" list (2 per family), and the existing Sets / Reps / Rest stat row. Escape / close / focus trap / focus return behavior kept (and covered by a test).
- `exercise-visual.css`: styles for the demo stage, pose keyframes, pause/static states, demo button, muscle chip groups, mistakes list, focus demo layout, 320 px wrapping, and reduced-motion fallbacks.
- `WorkoutSession.tsx`: shows the looping demo (no controls) in the focus-mode current-exercise card; list thumbnails in Train/WorkoutSession stay static `ExerciseThumb` pictograms.
- `src/i18n/zh-trainmotion.ts` (`ZH_TRAINMOTION`) with zh strings for every new English string; wired into `src/i18n.ts` with one import and one lookup addition.
- `src/train-motion.test.tsx`: tests that every family renders a demo with two poses, the play/pause `aria-pressed` toggle, the reduced-motion static end pose + step button, data coverage for mistakes/secondary muscles and zh strings, and detail-sheet cues/mistakes/Escape/focus return/reduced-motion stepping.

## Files
- Modified: `src/components/exercise/ExerciseDetailSheet.tsx`, `src/components/exercise/exercise-visual.css`, `src/pages/WorkoutSession.tsx`, `src/i18n.ts`
- New: `src/components/exercise/ExerciseDemo.tsx`, `src/components/exercise/demoData.ts`, `src/i18n/zh-trainmotion.ts`, `src/train-motion.test.tsx`
- Existing `ExerciseThumb.tsx` and `exerciseVisual.ts` unchanged (list thumbnails remain static).

## Test results
- `npx vitest run src/train-motion.test.tsx`: 7 passed (1 file).
- Full suite / tsc / lint / build not run per RULES CPU cap.

## Known gaps
- "Swap exercise" button is omitted from the detail sheet: the app has swap logic in `Train.tsx`, but `Train.tsx` and `components/train/*` are outside this lane's ownership and the sheet has no swap callback to wire to. Adding it needs an `onSwap` prop pass-through from `Train.tsx`.
- Secondary muscles and common mistakes are curated per movement family (not per individual exercise) because the exercise library has no per-exercise secondary/mistake fields.
- Existing sheet test compatibility: the demo SVG carries the `ev-thumb--lg` class so the r7 test selector for the large in-sheet visual still resolves.
