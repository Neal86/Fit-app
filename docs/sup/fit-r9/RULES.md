# OkiFit supervisor round r8 - lane rules

Product: OkiFit, AI exercise + diet coach with goal tracking (React 18 + Vite + TypeScript; API server in server/). Market: overseas first, en-US copy is primary; Chinese (zh) translations must also be added for every new UI string.
Quality bar: visuals and UX must match or beat MyFitnessPal, Fitbod, Cal AI and Noom. Follow docs/sup/fit-r9/UI-SPEC.md (design tokens, type scale, motion table, page specs). It is the source of truth for colors, spacing, motion and copy tone.

## Hard rules
- Work only inside this git worktree. Never push, never merge, never deploy, never touch other folders.
- File ownership: edit ONLY the existing files listed as owned in your lane task. You may create new files under the paths your task allows. Do NOT edit src/app.css, src/store.tsx, src/storeContext.ts, src/pages/Profile.tsx, src/lib/sync.ts, src/lib/api.ts, src/i18n/zh.ts or anything in server/ (other open PRs change them). Put new CSS in your own new CSS file and import it from your own component.
- Translations: put new zh strings in your own new file src/i18n/zh-<lane>.ts exporting `export const ZH_<LANE>: Record<string, string>`. Wire it in src/i18n.ts with one import line and by changing the zh lookup in translate() to `ZH[text] ?? ZH_<LANE>[text] ?? text`. Keep that edit minimal; the supervisor merges these lines across lanes.
- No paid services. Small open-source npm packages only if clearly needed; prefer CSS and SVG. Illustrations: hand-written inline SVG React components (no external image URLs, no copyrighted art).
- Respect prefers-reduced-motion (no movement, instant swaps), visible keyboard focus, text contrast >= 4.5:1 in light and dark (inspect src/styles.css and src/app.css to see how the app does dark mode and follow the same mechanism), touch targets >= 44px, no horizontal overflow at 320px width.
- Keep all existing tests passing. Add vitest tests for your new behavior in src/ (for example src/<lane>.test.tsx).
- MACHINE LIMIT (important): this agent runs under a hard CPU cap of about one core. Heavy commands hang and time out. NEVER run: npm run lint, npm run build, npm run check, npx tsc -b, npx eslint ., npx vite, npm run dev, any dev server, Playwright, python screenshot scripts, netstat/tasklist loops. The supervisor runs type-check, lint, the full test suite, build and screenshots after you finish, outside the cap.
- You MAY run only your own test file, once or twice: `npx vitest run src/<lane>.test.tsx` (give it up to 4 minutes). If a shell command times out, do not retry it in a loop; continue coding carefully and note it in the report.
- Write type-safe code (strict TypeScript, no any, no unused variables/imports, React hooks rules) because the supervisor's tsc/eslint gate is strict.
- Commit your work on the current branch with clear messages (git add -A; git commit). Never commit node_modules (it is a junction).
- Finish by writing docs/sup/fit-r9/<LANE>-REPORT.md: what changed, files, test results, known gaps. Commit it too.




