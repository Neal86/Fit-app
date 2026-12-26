# Lane coach-mobile (FIT-UX-11b)
Goal: the AI Coach page on mobile 390x844 must look like a live chat app (Cal AI / Noom coach), with no large empty area, light and dark, en and zh, signed in and guest.

Owned existing files (only these may be edited): src/pages/Coach.tsx, src/components/coach/*, src/pages/CoachCards.tsx and src/pages/CoachActions.tsx (if present), src/i18n.ts (only the two-line zh wiring described in RULES).
New files allowed: src/components/coach/* (new), src/i18n/zh-coachmob.ts (export const ZH_COACHMOB), src/coach-mobile.test.tsx.

Requirements
1. Mobile thread: when the conversation is short or empty, the greeting bubble plus a "Today at a glance" mini card (calories left, today's workout, goal) and 3-4 suggested prompt chips fill the space between header and composer; content is anchored to the bottom near the composer like chat apps, not floating at the top with blank space below.
2. Composer is pinned to the bottom above the tab bar (safe-area aware), 44px send button, placeholder text with example question; never covered by the tab bar.
3. Typing indicator (three dots, reduced-motion = static) while waiting for a reply; error bubble with Retry on failure; guest state keeps the sign-in CTA but still shows chips and composer.
4. Desktop 1440 layout unchanged except the same empty-thread fill.
5. Dark mode contrast >= 4.5:1, focus rings, keyboard path: chips -> composer -> send.
6. zh strings for every new English string in src/i18n/zh-coachmob.ts.
7. Tests in src/coach-mobile.test.tsx: empty thread shows greeting + at-a-glance + chips; composer present for guest; typing indicator shown while pending. Existing tests must keep passing.