# Lane landing-paywall (FIT-UX-11a)
Goal: Landing and Paywall must match or beat Cal AI / Noom / MyFitnessPal web landing and paywall at mobile 390x844 and desktop 1440x900, light and dark, en and zh.

Owned existing files (only these may be edited): src/pages/Landing.tsx, src/pages/Pro.tsx, src/components/landing/*, src/components/paywall/*, src/i18n.ts (only the two-line zh wiring described in RULES).
New files allowed: src/components/landing/*, src/components/paywall/* (new), src/i18n/zh-landpay.ts (export const ZH_LANDPAY), src/landing-paywall.test.tsx.
Do not change prices, plan names, Stripe calls or checkout logic.

Requirements
1. Landing header at 390px: logo, "Sign in" and the primary CTA must stay on ONE line each (no wrapping); use white-space: nowrap, a compact CTA label on narrow widths, or move Sign in into a text link; no horizontal overflow at 320px.
2. Paywall mobile 390x844: the plan selector (monthly $9.99 / yearly $59.99 with savings badge / family $89.99 for 4) must be visible above the fold, right under a shorter hero; move long feature lists below the plans. Yearly preselected with "Best value". Sticky CTA keeps working and shows the selected plan price.
3. Paywall desktop: plans side by side as comparison cards with a short check list per plan; clear selected state, focus ring, keyboard selectable (radio group semantics).
4. Add a compact trust row on both pages (cancel anytime, secure payment by Stripe, fair-use AI on Pro) - plain text + inline SVG icons, no fake reviews, ratings or user counts.
5. Dark mode contrast >= 4.5:1, prefers-reduced-motion respected, 44px targets.
6. zh strings for every new English string in src/i18n/zh-landpay.ts.
7. Tests in src/landing-paywall.test.tsx: header CTA labels render; plan radio group has 3 options with yearly selected by default; trust row present. Existing tests must keep passing.