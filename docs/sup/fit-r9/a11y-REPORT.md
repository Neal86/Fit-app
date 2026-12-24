# Lane a11y (FIT-UX-16) report

Goal: remove axe-core WCAG 2.1 AA `color-contrast` and `label-content-name-mismatch` violations without redesigning pages. Brand fills, rings, layout, motion, 320px overflow and touch targets were left unchanged.

## Files changed

- `src/components/a11y/a11y-r9.css` (new): token and day-chip text colour overrides.
- `src/App.tsx`: one new CSS import line (`./components/a11y/a11y-r9.css`).
- `src/pages/Landing.tsx`: language toggle accessible name now starts with its visible text.
- `src/components/today/MacroRings.tsx`: removed redundant `aria-label` from the two nutrition ring links.
- `src/pages/Dashboard.tsx`: water chip `aria-label` now starts with its visible water amount.
- `src/components/train/WeekStrip.tsx`: week-day button `aria-label` now starts with the visible weekday, date and short status.
- `src/components/nutrition/FastLog.tsx`: removed redundant `aria-label` from the snap button.
- `src/landing.test.tsx`, `src/landing-paywall.test.tsx`, `src/food-cal.test.tsx`: updated lookups to match the visible-text names.
- `src/a11y-r9.test.tsx` (new): en + zh assertions for Landing, Nutrition and Train.

## 1. color-contrast (light and dark)

Contrast ratios below are WCAG 2.1 relative-luminance ratios.

| Element / token | Theme | Old colour / background | Old ratio | New colour / background | New ratio |
| --- | --- | --- | --- | --- | --- |
| `--muted` text (app.css / styles.css) | Light | `#6f7c8f` on `#ffffff` | 4.24:1 | `#5b6779` on `#ffffff` | 5.74:1 |
| `--muted` text (app.css / styles.css) | Light | `#6f7c8f` on `#f5f7fb` | 3.95:1 | `#5b6779` on `#f5f7fb` | 5.35:1 |
| `--green-dark` text (`.link-button`, `.eyebrow`, `.page-header>span`, `.section-heading>a`, `.coach-card-head a`, `.day-chip.train`, etc.) | Light | `#15966d` on `#ffffff` | 3.74:1 | `#00664f` on `#ffffff` | 6.97:1 |
| `--green-dark` text on tint | Light | `#15966d` on `#effcf4` | 3.54:1 | `#00664f` on `#effcf4` | 6.60:1 |
| `--green-dark` text / `.link-button` | Dark | `#15966d` on `#192923` | 4.06:1 | `#34d399` on `#192923` | 7.90:1 |
| `.day-chip.rest` text | Light | `#3b82f6` on `#f0f7ff` | 3.41:1 | `#1d4ed8` on `#f0f7ff` | 6.21:1 |
| `.day-chip.rest` text | Dark | `#3b82f6` on `#0f2038` | 4.45:1 | `#60a5fa` on `#0f2038` | 6.43:1 |

Notes:
- Overrides use `html:root` / `html:root[data-theme=dark]` / `html:root:not([data-theme=dark])` so they win regardless of whether Vite loads the component stylesheet before or after `app.css`.
- The selected dark `--green-dark` value `#34d399` is also 7.97:1 on the `#0f2a1f` dark tint and 9.79:1 on `#0b1120`.
- `.day-chip.rest` override excludes `.fv-hero .day-chip` so the food hero keeps its own hero-on-dark colours.
- The reported `<b>` `#95a09e` rule was not present anywhere in the worktree (`rg -i 95a0` found no source match outside the task doc), so no rule was changed for it.
- Page-scoped tokens (`--lp-*`, `--dt-*`, `--fv-*`, `--cc-*`, `--pv-*`, `--pp-*`, `--ob-*`, `--sr-*`) already had >= 4.5:1 muted/text values and were not changed.

## 2. label-content-name-mismatch

All fixes work in en and zh without adding new UI strings.

- Landing `.lp-lang-toggle`: `aria-label` was `Switch to Chinese` / `Switch to English` while visible text is `中文` / `EN`. It is now `` `${langText} — ${langLabel}` `` (e.g. `中文 — Switch to Chinese`, `EN — Switch to English` / `EN — 切换到英文` in zh).
- Today `MacroRings` `.dt-ring-link--lg` and `.dt-ring-link--sm`: removed the redundant `aria-label` from the `<Link>` elements. `ProgressRing` keeps its descriptive `aria-label` on `role="img"`, so links still have a descriptive name (`... calories eaten` for the large ring, unchanged) derived from content and no longer carry an author label that omits the visible ring text/caption.
- Today Dashboard `.water-chip`: `aria-label` was `+250 ml water` while visible text is `0.0 / 2.5 L`. It is now `` `${waterLabel} — ${t('+250 ml water')}` ``, starting with the exact visible amount.
- Train `WeekStrip` `.dt-week-day` buttons: `aria-label` was `{weekday} {date}: Planned` while visible text is `{weekday} {date} Plan` (and `Rest` vs `Rest day`). It now starts with the visible text and appends the fuller status only when different, e.g. `Mon 24 Plan — Planned`, `Tue 25 Done`, `Wed 26 Rest — Rest day`.
- Food `FastLog` `.fv-snap`: removed `aria-label="Snap a meal"`; the button shows both `Snap a meal` and `Photo, barcode or search`, so the visible text is now the accessible name.
- Other owned `aria-label` controls either have no visible text (icon-only) or already include their visible label (e.g. `.fv-logbtn`, CoachRail prompt chips, SessionCard `Swap` button, MealCard `Add to {meal}`). No new zh strings were needed.

## 3. Tests and verification

- Added `src/a11y-r9.test.tsx`: renders Landing, Nutrition and Train in both en and zh and asserts every `button`/`a` with an `aria-label` includes its visible text (whitespace-normalised `textContent`, lower-cased). Icon-only controls are skipped.
- Updated existing lookups that used the old names: language toggle in `landing.test.tsx` and `landing-paywall.test.tsx`, snap button in `food-cal.test.tsx`.
- Ran `npx vitest run src/a11y-r9.test.tsx`: **1 file passed, 2 tests passed** (en and zh) in ~6.5s.
- Per the machine CPU cap, `lint`, `tsc`, `build` and the full test suite were not run here; the supervisor's gate should be run after merge.

## Known gaps

- `#95a09e` (mentioned for `<b>` text) was not found in the current worktree; nothing to change unless a different branch reintroduces it.
- `a11y-r9.css` targets text colours only, but overriding `--green-dark` also darkens/lightens a few non-text accents that share the token (focus outlines, some borders, the settings toggle track). No button or ring brand fill was changed.
- Full axe scan was not run locally (no browser/audit run allowed under the cap); changes were derived from the reported rule types and checked by source/test inspection.
