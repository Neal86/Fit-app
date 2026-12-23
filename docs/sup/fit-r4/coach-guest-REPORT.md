# Lane coach-guest (FIT-UX-07) report

## What changed
- **Guest state**: signed-out visitors now get the full chat-first Coach page: the local plan/goal greeting bubble, 4 prompt chips, composer, disclaimer, and a guest-preview note. Sending or tapping a chip renders the user's bubble followed by a friendly coach reply explaining what the signed-in AI coach does, with a primary `Sign in or create a free account` link to `/profile`. Guest sends are local-only: no `api.aiCoach` call, no `confirmAiRequest`, and no writes to `state.coachChat`.
- **Desktop layout (>= 1024px)**: added a two-column workspace. The chat column is capped at 720px and stretches to the viewport height with the composer pinned at the bottom; the sticky right rail has **Today at a glance** (calories left, workout today, streak — read-only from `dailyActions` and `streak`) and **Try asking** with accessible prompt buttons.
- **Mobile**: at <= 740px the composer area is fixed directly above the bottom navigation using the safe-area inset, prompt chips scroll horizontally, and the log/page leave clearance so nothing hides behind the fixed composer. No horizontal overflow at 320px.
- **Loading/error**: added a brief first-load skeleton overlay (skipped when reduced motion is on), kept the typing indicator, and kept the error bubble with inline Retry.
- **Accessibility/dark mode**: uses the existing `--cc-*` light/dark tokens, visible focus rings, >=44px touch targets for chips/composer/rail buttons/guest CTA, `aria-live="polite"` log, and Enter sends / Shift+Enter adds a newline (existing composer).
- **i18n**: added `src/i18n/zh-coachguest.ts` (`ZH_COACHGUEST`) covering every new English string and wired it into `src/i18n.ts` with one import and one fallback entry.

## Files
- Modified: `src/pages/Coach.tsx`
- Modified: `src/coach-chat.css`
- Modified: `src/i18n.ts` (2-line wiring only)
- Added: `src/components/coach/CoachRail.tsx`
- Added: `src/components/coach/FirstLoadSkeleton.tsx`
- Added: `src/i18n/zh-coachguest.ts`
- Added: `src/coach-guest.test.tsx`

## Test results
- `npx vitest run src/coach-guest.test.tsx` -> 6 passed (guest greeting/chips/composer/rail, guest chip CTA without API call, guest composer send, desktop rail snapshot, Chinese translations, first-load skeleton).
- Per the lane machine limit, did not run lint/typecheck/build/full suite or the existing `src/coach-chat.test.tsx`; existing accessible names and behavior (greeting, chip names, composer label, typing status, retry bubble) were kept intact. First run of the new test file had one test expectation mismatch (the pre-existing `Calories left` zh string wins over the new fallback); fixed the test to assert a new-key zh string, second run green.

## Known gaps
- Mobile composer offsets the bottom nav by `68px + env(safe-area-inset-bottom)`, matching the web `.mobile-nav` height; the native Capacitor override of nav padding can leave ~8px extra gap on devices with a large bottom safe area.
- At exactly 1024px viewport width the app sidebar leaves ~740px, so the two-column grid shrinks the chat column below 720px (still two columns, no overflow).
