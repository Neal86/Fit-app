# Lane landing-paywall (FIT-UX-11a) report

## What changed

### Landing (`src/pages/Landing.tsx` + `src/components/landing/landing-r6.css` + `src/components/paywall/TrustRow.tsx`)
- Replaced the two-button language segmented control with one 44px `Languages` toggle. It shows the target language (`中文` / `EN`), keeps a localized `aria-label`, and leaves room for the brand, `Sign in` and `Start free` on one line at 390px. Brand name only collapses at <=345px; `Sign in` stays visible at 320px.
- Added `white-space: nowrap` to brand, sign-in and header actions, with compact mobile padding at <=380px. At 320px the header is mark + language toggle + Sign in + Start free, with no horizontal overflow.
- Added the shared compact trust row in the hero (`Cancel anytime`, `Secure payment by Stripe`, `Fair-use AI on Pro`) using inline SVG icons and plain text. No reviews, ratings, counts or testimonials.
- Tightened the mobile hero type, CTA and card spacing so the value headline, CTA, trust row and both example cards fit comfortably in the first 844px.

### Paywall (`src/pages/Pro.tsx` + `src/components/paywall/PlanPicker.tsx` + `src/components/paywall/paywall-r6.css`)
- Shortened the hero to `Reach your goal faster with Pro` plus one supporting line. The illustration is hidden below 1024px so the plan selector sits directly under the hero.
- Moved the long `Everything Pro adds` feature grid and the two-in-one strip **below** the plans, trust row, signup form and terms. Order is now: hero -> plans -> sticky CTA -> trust -> signup -> terms -> benefits -> two-in-one -> comparison table -> FAQ.
- On mobile each plan card is a compact 3-row grid (badges, name + price, billing note). The three plans sit above the fold at 390x844; long checklists are hidden on mobile.
- On desktop the plans are side-by-side comparison cards with three short check items per plan (`All Pro AI coaching`, meal logging, plus billing/family details), a filled check, action border, tint and ring for selection, and a 3px focus ring. Radio-group semantics, roving tabindex and Arrow/Home/End keyboard selection are unchanged.
- Sticky CTA still shows the selected price for monthly/yearly/family (`Subscribe for $59.99`, etc.). While a free trial is available, the button keeps `Start N-day free trial` as its main label and adds `then $59.99/year` beneath it so the selected price stays visible.
- Replaced the old three-card trust section with the compact trust row directly below the plans/CTA.
- Plan prices, plan ids, Stripe checkout, portal/manage flow, trial eligibility and analytics calls were not changed.

### i18n
- Added `src/i18n/zh-landpay.ts` exporting `ZH_LANDPAY` with Simplified Chinese for every new landing/paywall string (new Pro hero, CTA trial subline, plan checklists and trust labels).
- Wired it in `src/i18n.ts` with one import line and one lookup insertion (`ZH_LANDPAY` after `ZH_LANDING`).

## Files
- Modified: `src/pages/Landing.tsx`, `src/pages/Pro.tsx`, `src/components/paywall/PlanPicker.tsx`, `src/components/paywall/TrustRow.tsx`, `src/i18n.ts`
- New: `src/components/landing/landing-r6.css`, `src/components/paywall/paywall-r6.css`, `src/components/paywall/trust-row-r6.css`, `src/i18n/zh-landpay.ts`, `src/landing-paywall.test.tsx`, this report
- Not edited: `src/app.css`, `src/landing.css`, `src/paywall-proof.css`, `src/store.tsx`, `src/storeContext.ts`, `src/pages/Profile.tsx`, `src/lib/*`, `src/i18n/zh.ts`, `server/*`

## Tests
- Ran `npx vitest run src/landing-paywall.test.tsx`: **6 passed** (header labels + language toggle, three plan radios with yearly selected and CTA price updates, trial CTA price, plans/trust before feature lists, landing/paywall trust rows, Chinese copy).
- Per lane rules, did not run lint, typecheck, build, dev server, Playwright, screenshots or the full test suite.
- Existing `landing.test.tsx` and `paywall-proof.test.tsx` contracts were preserved: same landing headings/links/routes/FAQ behavior, same paywall radiogroup/labels/price strings/comparison table.

## Known gaps
- Visual verification at 390x844 and 1440x900 in light/dark is left to the supervisor's build and screenshot pass; fold placement was tuned by CSS math (compact hero, 3-row mobile plan cards, short section heading, fixed CTA height).
- The paywall illustration is hidden below 1024px by design to keep plans above the fold; desktop still shows the inline SVG hero art.
- The family plan card still appears only when billing config enables family pricing (existing behavior). The `Coming soon` and logged-out `Create a free account` CTA labels remain unchanged.
- Header language switching on mobile is now a single toggle rather than showing EN and 中文 simultaneously; the localized aria-label announces the action.
