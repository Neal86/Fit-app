# misc REPORT (FIT-INV-MISC)

File: src/misc-states.test.tsx (only).

| Screen | States covered |
| --- | --- |
| LabelPhotoButton | offline/network error visible (role alert), busy cleared, retry succeeds; hidden when vision off |
| Review | AI request offline/failure shows error alert, weekly review stats/day-by-day/next-week still visible, retry button re-enabled |
| Admin | non-admin redirected to profile, no admin data shown; adminStats failure shows error; success renders seeded numbers and aggregated events |

Tests: `npx vitest run src/misc-states.test.tsx` -> 6 passed (1 file).
tsc: `npx tsc -p tsconfig.app.json --noEmit` -> clean (no output).
Todos: none.
Bugs: none.
