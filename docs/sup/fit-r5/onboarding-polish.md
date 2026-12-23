# Lane onboarding-polish (FIT-UX-10)
Goal: onboarding must match or beat Noom / Cal AI / Fitbod onboarding: goal first, one question per screen, tappable choices, illustration per step, motion between steps, and a plan-reveal moment at the end. Current state (after r1): goal-first 5 steps exist, but some steps still use plain number inputs/selects, the desktop view is a small card in a big empty page, and the end goes straight to the app without a "your plan is ready" moment.

Owned existing files (only these may be edited): src/pages/Onboarding.tsx, src/onboarding.css, src/components/onboarding/*, src/i18n.ts (only the two-line zh wiring described in RULES).
New files allowed: src/components/onboarding/* (new), src/i18n/zh-onbpolish.ts (export const ZH_ONBPOLISH), src/onboarding-polish.test.tsx.
Do NOT change routing, the store shape, or what data is saved; only how it is asked and shown.

Requirements
1. Inputs: replace plain selects with large tappable option cards/chips (activity level, experience, days per week, equipment). Height/weight/age use a big number field with +/- steppers and a unit toggle (metric/imperial if the app already supports it), numeric keyboard on mobile (inputMode).
2. Desktop (>= 1024px): two columns - the question on the left, the step illustration (existing or new inline SVG, no external images) large on the right; no small floating card.
3. Progress: thin progress bar + "Step n of N" + Back; slide/fade transition between steps (CSS, respects prefers-reduced-motion).
4. Plan reveal: after the last step show a "Your plan is ready" screen before entering the app: daily calories and macro split, workouts per week, and a small projected-weight line toward the goal with an estimated date (computed from data already collected, same formulas the app already uses), plus one primary button "Start my plan".
5. Keyboard: Enter advances when the step is valid; focus moves to the step heading on change; contrast >= 4.5:1 in light and dark.
6. zh strings for every new English string in src/i18n/zh-onbpolish.ts.
7. Tests in src/onboarding-polish.test.tsx: option cards selectable by click and keyboard, stepper +/- changes value, plan reveal shows calories and Start my plan. Existing onboarding/landing tests must keep their expectations (e.g. heading 'Your goal').
