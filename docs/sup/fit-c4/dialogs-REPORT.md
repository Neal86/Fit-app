# Lane dialogs (FIT-INV-DIALOGS) — report

## Files
- src/dialog-states.test.tsx (new, 8 tests)
- docs/sup/fit-c4/dialogs-REPORT.md

## States covered
| Screen | States |
| --- | --- |
| QuickAdd | empty/invalid weight cannot be saved; valid weight logs an entry dated today |
| SwapExerciseDialog | library loading; library fetch error; no-match empty message; pick replaces exercise and closes |
| Review | empty state (0 score/no data); success state with seeded logs, food and weights |
| AddFood | AI tab offline/connection error message; barcode request error shown (panel not blank) |

## Results
- `npx vitest run src/dialog-states.test.tsx`: 1 file passed, 8 tests passed
- `npx tsc -p tsconfig.app.json --noEmit`: clean

## Todos / bugs
- None (no it.todo, no app bugs found)
