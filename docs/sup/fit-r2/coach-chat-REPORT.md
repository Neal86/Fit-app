# Lane coach-chat (FIT-UX-03) report

## What changed
- Rebuilt the AI Coach page around a conversation thread: coach avatar header, a personalized greeting bubble built from the user's goal, today's calories/protein (`dailyActions`) and weekly sessions (`weeklyReport`), past messages, and a composer pinned to the bottom of the chat panel.
- Added 4 suggested prompt chips above the composer (`Plan today's workout`, `What should I eat for dinner?`, `Why did my weight go up?`, `Adjust my calories`); tapping one sends it through the existing `send` path.
- Added message bubbles aligned user right / coach left with timestamps, a typing indicator with three animated dots and skeleton lines (static "Thinking..." and static skeleton under reduced motion), an error bubble with Retry that resends the same message and restores the composer text, and an `aria-live="polite"` log.
- Kept the existing AI request path unchanged: `confirmAiRequest`, `api.aiCoach`, `coachContext`, history trimming, quota handling (`isQuotaError` / `showUpgrade`), action links, `AiQuota`, account/verification/AI-enabled gates and `refreshAccount`.
- Moved existing secondary features (next best actions, proactive insights, readiness check-in, weekly review link and weekly check-in panel with apply/reset) into a collapsible `<details>` "Insights" section below the chat. `CoachCards.tsx` and `CoachActions.tsx` needed no edits.
- Added `src/coach-chat.css` with the r2 light/dark tokens, focus-visible outlines, 44px touch targets, reduced-motion handling, and responsive sizing for 320px/390px/1440px layouts.
- Added `src/i18n/zh-coach.ts` (`ZH_COACH`) and wired it into `src/i18n.ts` with one import and one lookup change.

## Files
- Modified: `src/pages/Coach.tsx`, `src/i18n.ts`
- New: `src/components/coach/CoachAvatar.tsx`, `src/components/coach/ChatBubble.tsx`, `src/components/coach/ChatComposer.tsx`, `src/components/coach/PromptChips.tsx`, `src/components/coach/TypingIndicator.tsx`, `src/components/coach/chatTime.ts`, `src/coach-chat.css`, `src/i18n/zh-coach.ts`, `src/coach-chat.test.tsx`, this report.

## Tests
- `npx vitest run src/coach-chat.test.tsx`: 6 passed (greeting/timestamps/chips/insights, chip send + reply actions, composer Enter vs Shift+Enter, error bubble + Retry resend, typing indicator, Chinese greeting/chips).
- Per lane machine limits, lint/type-check/build/full suite were not run; no other existing test files were executed.

## Known gaps
- Typing skeleton is shown inside the pending reply bubble while a request is in flight; there is no separate initial-history loading phase because chat history is local state.
- Unverified/signed-out/no-AI states still show the read-only greeting plus the existing gate message and no composer/chips.
- Unknown English server error messages remain untranslated in zh (same behavior as the existing `t((err as Error).message)` path).
- Insights are collapsed by default to keep chat primary; all existing cards/actions remain one tap away inside the section.
