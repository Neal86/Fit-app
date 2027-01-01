# OkiFit feature-to-screen inventory - v1 (2026-12-31, staging eb065c4)

Purpose: launch gate for UI work (RULES.md 2026-12-31). Every launch feature maps to a screen, a named design frame and acceptance criteria, with interaction-state coverage and the evidence that proves it.

Agreed visual target (preserve, do not replace): `docs/sup/fit-r9/UI-SPEC.md` (OkiFit iOS + Web design spec, frames below are its section names) + `docs/UIUX-2.0-P0-P2.md` (delivered + verified 2026-12-24, released to prod 52cca47). New screens since then (library, label photo, food DB, meal plan, GLP-1, Spanish) follow the same spec tokens and were screenshot-checked on staging (c2shot / exi18nshot).

Platforms: Web (okifit.okimonkey.com, PWA) = live surface. iOS / Android (Capacitor, com.okimonkey.okifit) = same screens; native-only states marked [N] are code-only until the user approves native builds.

State legend: L loading/busy, E empty, X error, P permission, O offline, S success. `ok` = proven by a test or scripted screenshot; `gap` = no proof yet; `n/a` = state does not exist for this screen. Offline is global: the PWA banner (src/components/Pwa.tsx) and the sync chip (App.tsx "Offline - saved locally") apply to every screen; local logging works offline, AI/sync need a connection.

## Outcome map (why each area matters)
- Activation / time-to-value: Landing, Onboarding, Today, first food log, first workout.
- Paid conversion: Pro page, PlanPicker, UpgradeSheet (Pro gates: meal plan, AI quota), NativePro [N].
- Retention: Train + session + summary, Progress, Coach, GLP-1 log, reminders.
- Support load: Sign-in / forgot password, account link, delete account, offline behaviour, errors that say what to do.

## Screens
| # | Screen (route / component) | Feature | Design frame | L | E | X | P | O | S | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Landing `/` (signed-out) | Offer, compare, CTA | r9 Web landing; UIUX-2.0 P0 | n/a | n/a | n/a | n/a | ok | ok | landing.test, landing-paywall.test, a11y-r9.test |
| 2 | Onboarding | Goal, body data, plan | r9 iOS onboarding steps | ok | ok | n/a (local, steppers clamp) | n/a | ok | ok | onboarding.test, onboarding-polish.test, core-e2e |
| 3 | Sign-in / register / forgot (AuthForm) | Optional account + sync | r9 account sheet | ok | n/a | ok | n/a | ok | ok | c4-auth (src/auth-states.test.tsx) |
| 4 | Account link `/profile` (AccountLink) | Link guest data to account | r9 settings | n/a | n/a | ok | n/a | n/a | ok | c4-auth |
| 5 | Delete account (DeleteAccount) | Store requirement | r9 settings | ok | n/a | ok | n/a | n/a | ok | c4-auth |
| 6 | Today `/` (Dashboard) | Rings, actions, today's workout | r9 Today; UIUX-2.0 P0 | ok | ok | n/a | n/a | ok | ok | dashboard-train.test, core-e2e |
| 7 | Food `/nutrition` | Log meals, water, macros | r9 Food | ok | ok | ok | n/a | ok | ok | food-cal, food-visual, a11y-r9, core-e2e |
| 8 | AddFood (search/AI/photo/barcode/manual) | USDA DB, AI, barcode | r9 Food add sheet | ok | ok | ok | gap[N camera] | ok | ok | fooddb.test, food-cal.test, c4-dialogs |
| 9 | Label photo (LabelPhotoButton) | Nutrition label OCR via /api/ai | r9 Food add sheet | ok | n/a | ok | n/a (file input) | ok | ok | label-photo.test, misc-states |
| 10 | QuickAdd | Fast calories | r9 Food | n/a | ok | ok | n/a | n/a | ok | c4-dialogs |
| 11 | Meal plan + shopping (MealPlanSheet) Pro | Weekly plan, list | r9 Food plan sheet | n/a | ok | n/a (local; clipboard failure caught) | n/a | n/a | ok | mealplan-ui.test, c4-pay (Pro gate) |
| 12 | Train `/train` | Plan, library, recovery map | r9 Train | n/a | ok | ok | n/a | ok | ok | dashboard-train, exercise-visual, a11y-r9 |
| 13 | SwapExerciseDialog | 850-move library search | r9 Train swap | ok | ok | ok | n/a | n/a | ok | c4-dialogs, exercise-db-i18n.test |
| 14 | ExerciseDetailSheet | Steps, photos, zh/es | r9 exercise detail | n/a | n/a | n/a | n/a | n/a | ok | exercise-db-i18n, exercise-photos, train-motion |
| 15 | Workout session `/train/:id` | Log sets, rest timer | r9 session | n/a | ok | n/a | n/a | ok(global) | ok | c4-workout, core-e2e (log) |
| 16 | Workout summary `/summary/:logId` | Saved, share, health write [N] | r9 summary | n/a | n/a | n/a | gap[N health] | n/a | ok | c4-workout; health write unit tests |
| 17 | Progress `/progress` | Weight, PRs, streak, GLP-1 | r9 Progress | ok | ok | n/a | n/a | ok | ok | progress-visual, glp1.test, paywall-proof |
| 18 | Coach `/coach` | AI chat (sign-in needed) | r9 Coach | ok | ok | ok | n/a | ok | ok | coach-chat, coach-guest, coach-mobile |
| 19 | Pro `/pro` + PlanPicker | Plans, yearly saving | r9 paywall; UIUX-2.0 P1 | n/a | n/a | ok | n/a | n/a | ok | landing-paywall, paywall-proof, c4-pay |
| 20 | UpgradeSheet | Pro gate prompt | r9 paywall sheet | n/a | n/a | n/a | n/a | n/a | ok | c4-pay |
| 21 | NativePro [N] | Store purchase / restore | r9 iOS paywall | ok | n/a | ok | n/a | n/a | ok | c4-pay (mocked store) |
| 22 | Profile `/profile` | Settings, language, units | r9 settings | n/a | n/a | ok | n/a | ok | ok | coach-* tests, i18n tests |
| 23 | Review `/review` | Weekly review | r9 review | n/a | ok | ok | n/a | n/a | ok | c4-dialogs, misc-states |
| 24 | Challenges / Family / Community | Social (FIT-02) | r9 (post-launch polish) | ok | ok | ok | n/a | ok (Community; others no offline code) | ok | social-states (18) |
| 25 | Admin `/admin` | Internal ops | none (internal) | n/a | n/a | ok | ok (non-admin redirect) | n/a | ok | misc-states |

Round c4 (2026-12-31) proofs merged: src/auth-states.test.tsx (15), src/pay-states.test.tsx (9), src/workout-states.test.tsx (4), src/dialog-states.test.tsx (8). Round c5: src/social-states.test.tsx (18), src/misc-states.test.tsx (6).

## Acceptance criteria (launch gate)
1. Rows 1-23: every state that exists is `ok` or has a written reason (it.todo / [N] native pending user approval).
2. Every error state tells the user what happened and what to do next; no blank panel or crash (tests assert visible text).
3. Every screen at 390x844 and 1440x900: no horizontal scroll, no console errors (core-e2e, c2shot, exi18nshot).
4. en / zh / es: no untranslated residue on rows 1-23 (esshot residue scan, i18n tests).
5. Paid AI is enforced server-side (server/billing.mjs ai_quota; server.test.mjs "free AI quota, Pro via webhook"). The meal plan is generated locally, so its Pro gate is UI-only (acceptable for v1; a determined user could bypass it).
6. Native [N] states (camera permission, Health Connect / Apple Health permission, store purchase) are proven only after the user approves native builds; until then they are not claimed as done.

## Not claimed
- No design is marked complete from generated sample images. Real-device photo accuracy of label OCR needs prod AI.
