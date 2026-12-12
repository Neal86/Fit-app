# OkiFit UI/UX audit — 2026-12-12

Baseline: 96c69655a9270d08025d45ba6362648f6e70c45c (4.7.0). Real Chrome, isolated local test database; no production data.

## Coverage
16 route states × 4 configurations (320px EN light, 390px EN light, 390px ZH dark, 1440px EN light) = 64 baseline and 64 post-change cases. Route states: onboarding, Today, Train, workout preview, Food, Progress, Coach, Community, Profile, Pro, Family, Review, admin redirect (guest), Delete Account, reset password, verify email.
Post-change: no document horizontal overflow or captured page errors in the 64 cases.
3 widths × 2 interactive checks = 6 passes: Quick Add keyboard focus containment/Escape/return focus; start workout, log set, finish and render summary.
npm run check: lint, 52 frontend tests, 23 server tests and production build passed.

## Findings and changes
- 320px Today document overflow 359px: constrained equipment select and flex children; controls stack at narrow widths.
- Achievements/friends inaccessible directly from mobile navigation: added top-bar shortcut and accessible label; at <=360px moved sync visibility out of top bar (still available in profile).
- Modal focus reset on rerender, no focus trap or return: stable close callback, trap and restore focus; larger close target.
- Settings toggle hidden from keyboard: visually hidden native checkbox remains focusable; visible focus indicator.
- Family guest state had text-only links: clear guest card and sign-in action.
- Shared UI: active nav announcement, chart duplicate key for two data points, reduced motion, dark empty-state text, tap targets.

## Limits
Guest-state route rendering is not equivalent to authenticated admin, family board, paid checkout or AI verification. Native iOS/Android, real camera/barcode, OS share, live billing, mail and AI services were not tested. Guest admin redirects to profile by design. Deep scroll/individual interactions not exhaustively covered. No production deployment.
Evidence on N20630: uiux-evidence/baseline, verified, interaction (PNG and JSON); test log uiux-check-v2.log.

