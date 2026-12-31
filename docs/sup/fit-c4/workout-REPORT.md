# workout lane REPORT (FIT-INV-WORKOUT)

Files: `src/workout-states.test.tsx` (new, only file changed besides this report).

| Screen | States covered |
| --- | --- |
| WorkoutSession `/train/:id` | planned workout renders first exercise; start; log set updates `1/2` count; rest timer appears; leave via back link keeps progress after unmount/remount (1/2, done set, weight 40); discard asks `confirm` and keeps sets when cancelled; missing workout id redirects to Train empty state (`No plan yet` + `Generate starter plan`) |
| WorkoutSummary `/summary/:logId` | reached after `Finish and save`; shows `Workout complete`, title, `1 minute`, `1 sets`, `400 kg` volume; log persisted in store/localStorage history and activeSession cleared; `Share workout` button present |

Test: `npx vitest run src/workout-states.test.tsx` -> 1 file, 4 tests passed.
Typecheck: `npx tsc -p tsconfig.app.json --noEmit` -> clean (no output).
Todos: none. Bugs: none.
