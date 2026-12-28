# inline lane report

- Replaced remaining `zh ? ... : ...` user-visible text ternaries with `t()` / `translate()` in: AdminOperations, AuthForm, BodyComparison, CoachActions, DailyActions, GoalCards, Measurements, MotionGuide, MuscleMap, Pwa, WatchCompanion, WorkoutShare, aiConsent, goalCard, goals, main, native, Challenges, Coach, Community, Family, NativePro, Profile, WorkoutSession, store.
- Added `src/i18n/zh-inline.ts` (345 English→Chinese entries), `src/i18n/es/inline.json` (345 Spanish entries), `docs/sup/fit-c1/inline-keys.json` (key list).
- Wired `ZH_INLINE` into the `src/i18n.ts` zh lookup chain and spread `src/i18n/es/inline.json` into `src/i18n/es.ts`.
- Kept non-text choices untouched (locale codes, data arrays, demo URLs, store links, notification/reminder language arguments, tests).
- Placeholder-wrapped keys (e.g. `{coach}Weekly review`, `{w}Share image`, `{m}Chest`, `{s}Set`, `{f}Shared challenges`) preserve exact English output where existing zh dictionaries already mapped the same English key to different Chinese.
- Gate (a): `PASS 345 keys`.
- Gate (b): `npx vitest run src/i18n-es.test.ts src/settings-visual.test.tsx src/progress-visual.test.tsx` -> 3 files, 14 tests passed (confirmed with `--maxWorkers=1`; parallel run flaked on Profile lazy-route 1s timeout under machine load).
- Gate (c): grep for `=== 'zh' ? '` outside `src/i18n/*` and tests shows only allowed non-text cases: AddFood/ExerciseDetailSheet/ExerciseGuide/MuscleMap data keys and locale, `lib/aiConsent.ts` lang mapping, `lib/exerciseInfo.ts` demoUrl, Landing/Onboarding language labels, Profile track/reminder args, i18n date/html locale.
