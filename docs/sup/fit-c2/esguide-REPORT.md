# Lane esguide report (FIT-PEER-10)

Files changed:
- src/i18n/es/exguide.json (new): Spanish steps/tip/muscles for all 44 ids in EXERCISE_INFO.
- src/i18n/es.ts: import exguide + export ES_EXGUIDE.
- src/components/ExerciseGuide.tsx: uses ES_EXGUIDE when lang==='es' for steps, tip and muscles.
- src/components/exercise/ExerciseDetailSheet.tsx: uses ES_EXGUIDE when lang==='es' for cues/tip.
- src/native.ts: scheduleReminders lang type widened to 'en' | 'zh' | 'es'. Reminder strings go through translate(); Spanish entries already present in es/inline.json and es/ui-3.json, so no new literals needed.
- src/pages/Profile.tsx: both scheduleReminders calls map es -> 'es'.
- src/es-guide.test.tsx (new): coverage check for all ids, ExerciseGuide es render, en unchanged, scheduleReminders('es') with Capacitor mocked non-native.

Test: `npx vitest run src/es-guide.test.tsx` - 1 file, 4 tests passed.
tsc: `npx tsc -p tsconfig.app.json --noEmit` - clean (no output).
Open questions: task says 43 exercises; EXERCISE_INFO currently has 44 ids, all covered.
