# Lane paywall-proof (FIT-UX-08)
Goal: the Pro paywall and the landing page must convert at least as well as and look as polished as Noom / Cal AI / Fitbod paywalls and landing pages.

Owned existing files (only these may be edited): src/pages/Pro.tsx, src/pages/Landing.tsx, src/components/landing/* (existing ones), and the landing CSS file Landing.tsx already imports, src/i18n.ts (only the two-line zh wiring described in RULES).
New files allowed: src/components/paywall/*, src/components/landing/* (new), src/paywall-proof.css, src/i18n/zh-paywall.ts (export const ZH_PAYWALL), src/paywall-proof.test.tsx.
Do NOT change prices, plan ids, Stripe or checkout logic, or src/lib/pro.ts; only presentation. Prices: Pro $9.99/month, $59.99/year (show "save 50%" and $5.00/month equivalent), Family plan for 4 at $89.99/year - read them from wherever Pro.tsx already gets them.

Requirements - Paywall (Pro.tsx)
1. Hero with a short benefit headline and an inline SVG illustration of the AI coach + a progress chart (hand-written SVG, no external images).
2. Plan selector cards: Yearly (pre-selected, "Best value" badge, per-month equivalent), Monthly, Family. Clear selected state not by color alone (check icon + border), keyboard selectable (radio group semantics).
3. Free vs Pro comparison table (rows such as AI coach chats, personalized workout plans, photo meal logging, progress insights, family sharing) with check / dash icons and accessible text.
4. Trust row: cancel anytime, secure Stripe payment, fair-use note for AI. Honest copy only: NO fabricated reviews, ratings, user counts or testimonials.
5. Sticky primary CTA on mobile, safe-area aware; restore / manage subscription link kept if it exists.
Requirements - Landing social proof (Landing.tsx)
6. Add a "How it works" 3-step section (set goal -> get plan -> chat with coach & track) with small inline SVG icons, and a feature grid comparing what OkiFit does in one app (workouts + meals + AI coach + progress). Again honest: no fake testimonials, ratings or user counts.
7. Add a short FAQ accordion (accessible disclosure buttons) covering price, cancel, data privacy, which devices.
General
8. Motion per UI-SPEC (fade/slide in on view, reduced-motion = none), dark mode via the app's existing mechanism, contrast >= 4.5:1, focus rings, touch targets >= 44px, no overflow at 320px, 2-column where sensible at >= 1024px.
9. zh strings for every new English string in src/i18n/zh-paywall.ts.
10. Tests in src/paywall-proof.test.tsx: yearly preselected, plan switching by keyboard, comparison table rendered, FAQ toggles; existing landing/pro tests still pass.
