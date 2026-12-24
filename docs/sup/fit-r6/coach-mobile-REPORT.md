# Lane coach-mobile (FIT-UX-11b) report

## What changed
- Mobile Coach page now reads as a full-height live chat:
  - On <=740px the page header is hidden and the chat card goes edge-to-edge from the mobile top bar down to the tab bar (`100dvh` minus top bar + nav + safe-area insets), so there is no wasted chrome or blank page area.
  - The composer is a normal bottom child of the chat flex column instead of a fixed overlay, so it always sits pinned above the tab bar, never gets covered by it, and shrinks the scroll log when it grows (quota banner, chips, etc.).
  - Composer send button stays 44x44; textarea placeholder now shows an example question (`Ask your coach… e.g. What should I eat for dinner?`), while the accessible label still reads `Message your coach…`.
- Empty / short thread fill:
  - New `CoachThreadFill` renders a compact "Today so far" snapshot card (calories left / today's workout / current goal) plus 4 suggested prompt chips inside the thread, shown when the signed-in or guest conversation is empty and not busy/erroring.
  - Chat log first child uses `margin-top: auto`, so short threads settle at the bottom next to the composer like chat apps instead of floating at the top with a large blank area below.
  - Once a conversation starts, the suggested chips move back above the composer as quick replies (no duplicate chips in DOM at once).
  - Desktop keeps the existing two-column workspace and rail; the same empty-thread fill appears in the desktop chat log.
- Guest state:
  - Keeps the sign-in CTA inside the guest reply bubble and now also links the guest note to `/profile`; chips and composer remain available.
- Reused existing typing indicator (three dots, static text under reduced motion) and error bubble with Retry; both tested.
- New Chinese strings added in `src/i18n/zh-coachmob.ts` (`ZH_COACHMOB`) and wired into `src/i18n.ts` translate lookup (one import line + `?? ZH_COACHMOB[text]`).
- New CSS lives only in `src/components/coach/coach-mobile.css`; `src/coach-chat.css` was not edited. It relies on the existing `--cc-*` theme tokens (light/dark), so dark contrast and focus rings match the existing coach chat styles.

## Files
Modified:
- `src/pages/Coach.tsx`
- `src/components/coach/ChatComposer.tsx`
- `src/i18n.ts` (zh wiring only)

Added:
- `src/components/coach/CoachGlance.tsx`
- `src/components/coach/CoachThreadFill.tsx`
- `src/components/coach/coach-mobile.css`
- `src/i18n/zh-coachmob.ts`
- `src/coach-mobile.test.tsx`
- `docs/sup/fit-r6/coach-mobile-REPORT.md`

## Test results
- `npx vitest run src/coach-mobile.test.tsx`: 5/5 passed.
  - empty thread shows greeting + today snapshot + chips
  - guest keeps chips, composer (with example placeholder) and sign-in CTA
  - typing indicator while pending, then reply and chips restore
  - error bubble with Retry
  - zh translations for new glance card, suggestions and placeholder
- Existing coach tests were kept compatible by using distinct copy for the new snapshot card (no duplicate `getByText`/role matches with the desktop rail).

## Known gaps / notes
- Per lane CPU limits, lint/typecheck/build/full test suite/screenshots were not run here; supervisor will run them.
- Mobile layout height is tuned for the existing top bar (~60px) + bottom nav (~68px) with safe-area env() adjustments; on very short viewports the chat keeps a 360px min-height and the page scrolls.
- The desktop rail and mobile snapshot card intentionally use distinct labels ("Today at a glance" vs "Today so far") to keep copy specific to each surface and avoid duplicate accessible text nodes.
