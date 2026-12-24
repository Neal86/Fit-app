# Lane settings-visual (FIT-UX-13) — report

## What changed
- Redesigned the existing Settings / Profile page purely through CSS, without touching `src/pages/Profile.tsx`, `src/app.css`, `src/store.tsx`, or other owned-by-other-PR files.
- Added `src/components/settings/settings-r7.css`, scoped under `.settings-r7`:
  - Design tokens from `docs/sup/fit-r7/UI-SPEC.md`, light and dark (`:root[data-theme=dark] .settings-r7`), no external images/fonts.
  - Centered `max-width: 720px` settings column; CSS grid/flex layout collapses cleanly to 320px.
  - Profile summary restyled as a compact profile card (avatar, stats rows, estimate note).
  - Profile form restyled as grouped rows: label left, right-aligned values/selects, 52px minimum rows, full-width Save button; checkbox rows keep native accessible checkboxes.
  - Settings cards as grouped rounded sections with section headings, leading icon tiles (CSS masks with hand-written inline SVG data URIs), row separators, chevrons on links/actions.
  - Segmented controls, number/time inputs, selects, and toggles restyled as iOS-style controls while keeping native inputs for accessibility.
  - Account & sync card moved to the bottom (`order`) so destructive actions (Sign out, Delete account, Reset app) sit at the end, rendered as red text with a soft red icon tile and no heavy red fill. Delete confirmation modal restyled with red-text confirm button (no heavy red fill).
  - Subscription, Health data, Your data, family plan box, CSV export links, legal links, auth form, and Apple Watch panel styled to match.
  - Added CSS-generated card header “Goals & body” with Chinese variant via `html[lang="zh-CN"]` (no new React strings; `src/i18n.ts` untouched).
  - Focus-visible outlines, 44px minimum interactive targets, 16px inputs to avoid mobile zoom, `prefers-reduced-motion` and `html[data-motion=reduced]` support.
- Updated `src/App.tsx` only:
  - one CSS import: `import './components/settings/settings-r7.css'`
  - wrapped the `/profile` route element in `<div className="settings-r7">`.
- Added `src/settings-visual.test.tsx`:
  - renders the `/profile` route through `App`, asserts it renders inside `.settings-r7` wrapper and that key controls (Save profile, Name, Units radios, Goal, checkboxes, toggles, panel headings, Export/Import/Reset, Install web app, Terms/Privacy) are present.
  - verifies saving the profile form still persists the updated name.

## Files
- Modified: `src/App.tsx` (import + route wrapper only)
- Created: `src/components/settings/settings-r7.css`
- Created: `src/settings-visual.test.tsx`
- Created: `docs/sup/fit-r7/settings-visual-REPORT.md`

## Test results
- `npx vitest run src/settings-visual.test.tsx` — 2 tests passed (run after final CSS changes; test runtime ~2.5s).
- Per lane machine-limit rules, did not run full `lint`, `tsc`, `build`, or other suites; supervisor will run them. Code is strict-TS safe (no `any`, no unused imports/variables) and CSS braces/parens balanced.

## Known gaps / notes
- `src/pages/Profile.tsx` cannot be edited in this lane, so section grouping/order and the “Goals & body” header are achieved via CSS ordering + generated content rather than DOM changes. Existing panel titles (`Account & sync`, `Subscription`, `Preferences`, `Health data`, `Your data`) are preserved verbatim for functionality/labels.
- Apple Watch panel and PWA install link depend on native/PWA conditions and were styled from markup inspection rather than exercised in tests.
- English/Chinese layout at 320/390/1440 and actual color contrast were verified by CSS token choices and overflow-safe grid rules, not by browser screenshots (not permitted under the CPU cap).
