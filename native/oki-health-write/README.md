# oki-health-write (local Capacitor plugin)

Writes a finished OkiFit workout to the phone's health store. JS side: `src/lib/healthWrite.ts`.

- iOS: HKWorkoutBuilder -> HKWorkout (activity type, start/end, OkiFit brand, external UUID) + active energy sample. Needs the HealthKit capability (already in App.entitlements) and NSHealthUpdateUsageDescription.
- Android: Health Connect ExerciseSessionRecord + ActiveCaloriesBurnedRecord with clientRecordId (retries update instead of duplicating). Permissions WRITE_EXERCISE and WRITE_ACTIVE_CALORIES_BURNED; the Play Console health-permission declaration must list both.
- Installed through package.json as `file:native/oki-health-write`, so `npx cap sync` adds it to the iOS SPM package and the Android Gradle settings. Not compiled yet (native builds wait for the owner's go-ahead).
