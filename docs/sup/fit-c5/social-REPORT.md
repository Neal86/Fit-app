# Lane social (FIT-INV-SOCIAL) report

## Files
- src/social-states.test.tsx (new)
- docs/sup/fit-c5/social-REPORT.md (new)

## States covered
| Screen | guest | loading/busy | empty | error | offline | success |
|---|---|---|---|---|---|---|
| Challenges | sign-in prompt + link | check-in button disabled while pending | create/join CTA with empty board | alert + page usable | n/a (no offline code) | title + leaderboard names + check-in |
| Family | sign-in prompt + link | Loading status; join button disabled while pending | "No items yet." x3 | alert + family plan link | n/a (no offline code) | seeded item texts + actions |
| Community | sign-in prompt + link | Saving… disabled while pending | "No public workout records this week yet." | alert + links usable | syncStatus=offline warning; navigator offline request failure error | nickname, invites, leaderboard entries, rank |

## Results
- `npx vitest run src/social-states.test.tsx`: 18 passed (1 file).
- `npx tsc -p tsconfig.app.json --noEmit`: clean.

## Todos / bugs
- No todos, no bugs found. No source changes.
