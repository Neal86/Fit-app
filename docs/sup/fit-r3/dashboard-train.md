# Lane dashboard-train (FIT-UX-06)
Goal: Today dashboard and the workout plan page must match or beat Cal AI / MyFitnessPal (today) and Fitbod (training). Gaps: Today has no per-macro rings; Train has no visual muscle / exercise feedback.

Owned existing files (only these may be edited): src/pages/Dashboard.tsx, src/pages/Train.tsx, src/components/DailyActions.tsx, src/components/GoalCards.tsx, src/components/MuscleMap.tsx, src/i18n.ts (only the two-line zh wiring described in RULES).
New files allowed: src/components/today/*, src/components/train/*, src/dashboard-train.css, src/i18n/zh-today.ts (export const ZH_TODAY), src/dashboard-train.test.tsx.
Do NOT edit Nutrition.tsx, AddFood.tsx, Coach.tsx, Progress.tsx or components/nutrition|coach|progress (other lanes own them).

Requirements - Today (Dashboard.tsx)
1. Top hero: calories remaining as a large ring (eaten / goal / burned) plus three smaller rings for protein, carbs, fat with grams left; values read-only from existing store hooks. Tap ring -> nutrition page (existing route).
2. Today's workout card with exercise count, est. minutes, target muscles chips and a big Start button (existing start action); done state with checkmark.
3. Quick actions row (log meal, log weight, ask coach) 44px targets; keep DailyActions/GoalCards features reachable, restyled per UI-SPEC.
4. Greeting with date and streak; skeleton while loading; empty states that teach (no plan yet -> CTA).
Requirements - Train (Train.tsx)
5. Week strip (Mon-Sun) showing planned / done / rest days; selected day's session card.
6. Each exercise row: small muscle highlight (reuse MuscleMap, make it compact), sets x reps, last-time weight, and a recovery/freshness indicator per muscle group in a compact front/back body map at the top (derived from recent logged sessions; neutral when no data).
7. Clear primary CTA Start workout; swap/edit exercise actions stay reachable.
Both
8. Motion: ring fill animates 600ms on mount, reduced-motion instant. Dark mode via the app's existing mechanism, contrast >= 4.5:1, visible focus, aria labels for rings ("1,240 of 2,000 calories eaten"), no overflow at 320px, sensible 2-column desktop layout at >= 1024px.
9. zh strings for every new English string in src/i18n/zh-today.ts.
10. Tests in src/dashboard-train.test.tsx: rings render with values and aria labels, Start button present, week strip renders 7 days, muscle map compact renders; existing tests still pass.
