# Lane paywall-proof (FIT-UX-08) report

## What changed

### Paywall (`src/pages/Pro.tsx` + `src/components/paywall/*` + `src/paywall-proof.css`)
- Reworked the web paywall with UI-SPEC tokens, light/dark themes, a 2-column hero at desktop, and a hand-written inline SVG illustration of the AI coach plus an upward progress chart (`HeroArt`).
- Added a 3-card plan selector (`PlanPicker`): yearly preselected, "Best value" badge, computed "Save 50%" and per-month equivalent, monthly, and family (when billing enables it). Selected cards show a check icon, stronger border and tint, not color alone; `role="radiogroup"` / `role="radio"` semantics with roving tabindex and Arrow/Home/End keyboard switching.
- Added the Free vs Pro comparison as a real table with row headers, check/dash icons and screen-reader text ("Included" / "Not included"), plus progress insights and family sharing rows.
- Added a trust row: cancel anytime, secure Stripe payment, fair-use AI note. No reviews, ratings, counts or testimonials were invented.
- Kept pricing, plan ids, Stripe checkout, portal manage flow, trial logic, `src/lib/pro.ts`, auth flow, terms links and the Pro-owned manage subscription screen intact. Prices remain read from billing config (`$9.99/mo`, `$59.99/yr`, family `$89.99/yr`).
- Added a mobile sticky CTA bar (`<= 900px`) with `env(safe-area-inset-bottom)` and clearance above the app's mobile nav; on desktop the same CTA sits in normal flow.
- Added fade/slide motion with reduced-motion fallbacks, visible focus rings, 44px+ targets and 320px-safe wrapping.

### Landing (`src/pages/Landing.tsx`, `src/components/landing/*`, `src/landing.css`)
- "How it works" now has small hand-written inline SVG icons for goal, plan and coach/track, and step 3 explicitly covers chatting with the coach and tracking progress.
- Added an honest "one app" comparison band (`OneAppCompare`) under the feature grid: separate apps vs workouts + meals + AI coach + progress sharing one plan/log.
- Converted the FAQ to an accessible disclosure accordion: real buttons with `aria-expanded` / `aria-controls`, labelled regions, hidden closed answers and one-open-at-a-time behavior. Covers price (explicit Pro/Family prices), cancel, data privacy and which devices, plus existing free/equipment/medical questions.
- Added fade/slide-in-on-view animation for steps, features, pricing and FAQ with full `prefers-reduced-motion` / app reduced-motion handling.

### i18n
- Added `src/i18n/zh-paywall.ts` exporting `ZH_PAYWALL` with Simplified Chinese for all new paywall, trust, comparison, one-app, step and FAQ strings.
- Wired it into `src/i18n.ts` with one import and one lookup insertion (`ZH[text] ?? ZH_PAYWALL[text] ?? ...`).

## Files
- Modified: `src/pages/Pro.tsx`, `src/pages/Landing.tsx`, `src/landing.css`, `src/i18n.ts`
- New: `src/components/paywall/HeroArt.tsx`, `src/components/paywall/PlanPicker.tsx`, `src/components/paywall/ComparisonTable.tsx`, `src/components/paywall/TrustRow.tsx`, `src/components/landing/StepIcons.tsx`, `src/components/landing/OneAppCompare.tsx`, `src/paywall-proof.css`, `src/i18n/zh-paywall.ts`, `src/paywall-proof.test.tsx`, this report.

## Tests
- Ran `npx vitest run src/paywall-proof.test.tsx` (own test file only, per lane CPU limit): **4 passed** — yearly preselected, keyboard plan switching + CTA update, comparison table + accessible marks, FAQ accordion toggle.
- Did not run lint, typecheck, build or the full suite per RULES machine limit; existing landing/pro tests were left compatible by preserving existing headings, links, table count and route behavior.

## Known gaps
- Family plan card appears only when the billing config enables `family` (preserved existing behavior); comparison table includes the family-sharing row regardless and notes it is part of the Family plan.
- The native Pro screen (`NativePro.tsx`) and its restore-purchases flow were unchanged; the web Pro-owned page keeps the existing Manage subscription button.
