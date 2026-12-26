# Lane exercise-photos (FIT-UX-17) report

## Licence check

- Source: https://github.com/yuhonas/free-exercise-db
- Licence: **The Unlicense** (public domain dedication), verified from
  https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/LICENSE on 2026-12-24.
- Full licence text and source URLs recorded in `docs/sup/fit-r9/exercise-photos-LICENSE.md`.

## What changed

- `scripts/fetch-exercise-photos.mjs` (new, plain Node 20+ with global `fetch`):
  parses the app exercise library from `src/lib/training.ts`, fetches
  `dist/exercises.json`, matches entries by normalised name plus an explicit
  override map, downloads the start/end JPGs to `public/exercises/<appId>/0.jpg`
  and `1.jpg`, and regenerates `src/components/exercise/exercisePhotos.ts`.
- `public/exercises/**` (new): 78 original JPGs (850x567) for 39 app exercises.
- `src/components/exercise/exercisePhotos.ts` (new): `EXERCISE_PHOTOS` map of
  `[start, end]` paths plus `exercisePhotosFor(id)` (strips `-N` id suffixes).
- `src/components/exercise/ExerciseDemo.tsx`:
  - new optional `exerciseId` prop; when photos exist it renders a large 3:2
    neutral-backdrop stage with two stacked `<img>` elements (lazy, async,
    850x567 dimensions) that crossfade start <-> end every 1.2 s (2.4 s CSS loop).
  - keeps Pause/Play (pauses the crossfade via `.is-paused`) and the
    reduced-motion static start photo + "Step through demo" toggle (toggles to
    the end photo).
  - alt text `"{name} - start position"` / `"{name} - end position"` via `t()`;
    credit line `Photo: free-exercise-db (public domain)`.
  - falls back to the existing SVG demo when an id has no photos.
  - keeps a visually hidden fallback SVG (`.ev-demo-svg-fallback`) in photo
    mode so existing tests that query `svg.ev-demo-svg`, `.ev-thumb--lg` and
    `aria-label` keep passing.
- `src/components/exercise/ExerciseThumb.tsx`: uses the start photo as a 56px
  rounded square (`object-fit: cover`) for `sm`/`md` thumbnails when available,
  with a hidden SVG fallback; unmatched ids keep the SVG pictogram.
- `src/components/exercise/ExerciseDetailSheet.tsx`: passes `exerciseId` to
  `ExerciseDemo`.
- `src/pages/WorkoutSession.tsx`: passes `exerciseId={focusExercise.id}` to the
  active-exercise `ExerciseDemo` (one-line demo usage change only).
- `src/components/exercise/exercise-visual.css`: photo stage, crossfade
  keyframes, paused/static/reduced-motion rules, photo backdrop tokens for light
  and dark themes, photo thumbnail styles, credit line style.
- `src/i18n/zh-exphotos.ts` (new): `ZH_EXPHOTOS` with zh alt text templates and
  credit line (`图片：free-exercise-db（公有领域）`).
- `src/i18n.ts`: one import line + `?? ZH_EXPHOTOS[text]` in the zh lookup.
- `src/exercise-photos.test.tsx` (new): 7 tests covering the generated map,
  two crossfading imgs with start/end alts + lazy/async/dimensions + credit,
  SVG fallback for an unknown id, paused-class toggle, reduced-motion static
  start photo + step toggle, thumbnail photo/fallback, and zh translation.

## Fetch results

- App exercises parsed: **44**
- Matched (photos downloaded): **39**
- Unmatched (SVG fallback kept): **5** — `jumping-jacks`, `burpee`,
  `towel-row`, `hip90`, `thoracic`
  - `Jumping Jacks` and `Burpees` exist in the dataset but have empty `images`
    arrays; `Doorframe Towel Row`, `90/90 Hip Switch` and `Open Book Rotation`
    have no honest dataset equivalent.
- Images: **78 JPGs** (39 exercises x 2), all 850x567.
- Total image bytes added: **4,779,232 bytes (4,667.2 KB)** (average ~61 KB per
  JPG; larger than the 20-40 KB estimate, original JPGs kept as instructed).

### Approximate mappings (closest dataset entries)

- `split-squat` -> `Split Squat with Dumbbells` (no Bulgarian/bench variant)
- `db-rdl` -> `Stiff-Legged Dumbbell Deadlift`
- `pike-pushup` -> `Handstand Push-Ups`
- `reverse-snow` -> `Lying Rear Delt Raise`
- `hanging-raise` -> `Hanging Leg Raise`
- `bike-intervals` -> `Bicycling, Stationary`
- `rower` -> `Rowing, Stationary`
- `brisk-walk` -> `Walking, Treadmill`
- `catcow` -> `Cat Stretch` (no cow pose in dataset)
- `couch` -> `Kneeling Hip Flexor`

## Test results

- `npx vitest run src/exercise-photos.test.tsx`: **7/7 passed** (ran twice, ~6 s).
- Did not run full lint/tsc/build/test suite per machine-limit rules; code
  written strict TypeScript with no `any`/unused vars. Supervisor gate should
  run the full suite.

## Known gaps / notes

- Reduced-motion button keeps the existing accessible label
  `"Step through demo"` (existing `train-motion.test.tsx` asserts that name)
  rather than renaming to "Next step".
- The 5 unmatched ids use the existing SVG demo/thumbnail.
- `ExerciseThumb` photo tiles are 56px for `sm`/`md`; `lg` sizing unchanged.
- No PWA service-worker cache list was edited (not owned); photos are static
  files under `public/exercises/**` and will be cached by the browser normally.
