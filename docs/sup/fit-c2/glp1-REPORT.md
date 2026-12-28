# Lane glp1 report (FIT-PEER-09)

## Files changed
- src/types.ts: MedDose type, AppState.medLog, Preferences.glp1Enabled
- src/data.ts: medLog: [] in createInitialState
- src/lib/storage.ts: migrate arr, merge unionById, isPristine list
- src/lib/sync.ts, server/sync.mjs: 'medLog' appended to COLLECTIONS
- src/pages/Profile.tsx: "GLP-1 medication tracking" Toggle in Preferences
- src/pages/Progress.tsx: Glp1Card rendered when preferences.glp1Enabled
- src/components/Glp1Card.tsx, src/glp1.css: card, modal log form, history, disclaimer
- src/i18n/zh-glp1.ts, src/i18n/es/glp1.json, src/i18n.ts, src/i18n/es.ts: zh/es strings wired
- src/glp1.test.tsx: 6 tests

## Gate
- `npx vitest run src/glp1.test.tsx`: 6 passed
- `npx tsc -p tsconfig.app.json --noEmit`: clean

## Open questions
- None
