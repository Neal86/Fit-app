# okifit

okifit is an all-in-one fitness app for Web, iOS and Android: a personalised training plan, set-by-set workout logging with progressive overload, nutrition tracking with AI meal recognition, weight trends, and an AI coach that closes the loop every week. One React/TypeScript codebase, packaged for mobile with Capacitor, served by a small Node API.

## Features

**Training**
- Personalised weekly plan generated from goal, experience, equipment, sessions per week and session length (1–7 days, gym / dumbbells / bodyweight)
- AI-built plans on request ("sore knee, avoid deep squats"), validated before use
- Edit any workout: sets, reps, rest, day, add or remove exercises from a 45-exercise library
- Live sessions: weight / reps / RPE per set, rest timer with haptics and sound, pause/resume, survives app backgrounding and reloads
- Progressive overload (double progression): suggests the next load or reps from your last session
- Strength records with estimated 1RM, weekly volume

**Nutrition**
- Daily calorie and macro targets (Mifflin–St Jeor × activity, goal-based surplus/deficit, dated targets), with safety floors and pace caps
- Food log by meal: built-in food library, recents, custom foods, barcode lookup (Open Food Facts, camera scan where supported), AI estimate from a description, AI estimate from a meal photo, manual entry with macro sanity check
- Water tracking

**Progress & coaching**
- Body-weight log with 7-day average, trend (kg/week) and projected goal date
- Weekly check-in: sessions vs target, intake vs target, protein adherence, logging consistency
- Adaptive calorie adjustment suggested when the weight trend and logged intake disagree with the plan (one tap to apply)
- AI coach chat that sees your goal, targets, plan and this week's numbers, with built-in safety rules

**Free vs Pro**
- Free forever: training plans and logging, food search/barcode/manual logging, targets, progress, sync, no ads, plus 5 AI requests a week
- Pro ($9.99/month or $59.99/year with a 7-day trial): unlimited AI photo/text meal logging, AI coach, AI-built plans, smart calorie adjustments

**Platform**
- Chinese and English interface (follows the device, or switch in Profile); Chinese food library and exercise guides
- Local-first: works fully offline without an account
- Optional account: cloud backup and record-level multi-device sync (only changes are uploaded; nothing syncs mid-workout); account deletion in-app
- Email verification and password reset (any SMTP provider)
- Apple Health / Health Connect: imports weight and daily steps (read-only)
- Exercise guides: steps and form cues for every library exercise, with links to demo videos
- Operations: daily database backups (14 kept), anonymous usage counters, crash reports and an admin dashboard at `/admin`
- Metric and imperial units, reduced motion, workout reminders (native), JSON export/import (merge or replace)
- PWA with offline app shell; Capacitor iOS/Android with safe areas, back button, haptics, local notifications

## Architecture

```
src/            React app (Vite)
  lib/          Pure logic: training, nutrition, progress, storage/merge, API client
  pages/        Today, Train, Workout session, Food, Progress, Coach, Profile, Onboarding
server/         Node 22+ HTTP server (only runtime dependency: nodemailer)
  index.mjs     Auth, email flows, sync, AI proxy, barcode lookup, telemetry, admin, static hosting
  sync.mjs      Record-level sync with per-user revisions
  backup.mjs    Daily SQLite snapshots
  mail.mjs      Verification and reset emails (en/zh)
  ai.mjs        OpenAI-compatible chat client and prompts
  db.mjs        Built-in SQLite (node:sqlite)
```

The server stores users, hashed sessions, and each synced record with a per-user revision number, so devices download only what changed since they last synced. Profile, preferences and plan are last-writer-wins by change time. AI keys stay on the server; the app never sees them.

## Run locally

Requires Node.js 22 or newer.

```bash
npm install
npm run dev:api   # API on :3000 (accounts, sync, AI) — optional
npm run dev       # web app on :5173, proxies /api to :3000
```

Checks: `npm run check` (lint, unit + server integration tests, production build).

## Configuration

See `.env.example`. All variables are optional.

| Variable | Purpose |
| --- | --- |
| `AI_BASE_URL` | OpenAI-compatible endpoint, e.g. `https://api.openai.com/v1`, a LiteLLM proxy, DeepSeek, DashScope (Qwen), OpenRouter |
| `AI_API_KEY` | Key for that endpoint. Without it the AI features are hidden and everything else works |
| `AI_MODEL` | Chat model, e.g. `gpt-4o-mini` |
| `AI_VISION_MODEL` | Model for meal photos (defaults to `AI_MODEL`; `none` disables photos) |
| `AI_HOURLY_LIMIT` | AI requests per user per hour (default 40) |
| `DATA_DIR` | Where the SQLite database lives (`/data` in Docker — mount a volume) |
| `CORS_ORIGINS` | Extra web origins allowed to call the API |
| `SMTP_URL` | SMTP connection for account emails, e.g. `smtps://user:pass@smtp.example.com:465`. Without it, reset links are written to the server log and verification is skipped |
| `MAIL_FROM` | Sender, e.g. `okifit <no-reply@example.com>` |
| `APP_URL` | Public URL used in email links (defaults to the request host) |
| `ADMIN_EMAILS` | Comma-separated account emails that can open the admin dashboard |
| `BACKUP_KEEP` | Daily snapshots kept in `/data/backups` (default 14) |
| `STRIPE_SECRET_KEY` | Stripe secret key. With the two price IDs it enables Pro checkout |
| `STRIPE_PRICE_MONTHLY` / `STRIPE_PRICE_YEARLY` | Stripe recurring Price IDs (e.g. $9.99/month, $59.99/year). The app shows the real amounts from Stripe |
| `STRIPE_AUTOMATIC_TAX` | `1` to let Stripe Tax add sales tax / VAT at checkout |
| `STRIPE_PRICE_FAMILY` | Optional yearly family Price ID (e.g. $89.99/year for up to 4 people). The owner adds members by email in Profile |
| `STRIPE_WEBHOOK_SECRET` | Signing secret of the webhook endpoint `https://<domain>/api/stripe/webhook` |
| `FREE_AI_WEEKLY` | Free AI requests per user per week (default 5) |
| `LEGAL_NAME` / `LEGAL_ADDRESS` / `SUPPORT_EMAIL` | Operator details shown in the terms and privacy policy. Set before public launch |
| `PRO_EMAILS` | Emails that get Pro without paying (team, testers) |
| `PRO_AI_DAILY` | Pro fair-use ceiling: AI requests per user per 24 h (default 50, 0 = none) |
| `FAMILY_SIZE` | People on a family plan, owner included (default 4) |
| `AI_IMAGE_DETAIL` | Image detail for photo recognition: `auto` (default), `low` (cheapest), `high` |
| `AI_REASONING_EFFORT` | For gpt-5 / o-series models only, e.g. `minimal` or `low` |
| `AI_PRICE_IN` / `AI_PRICE_OUT` | USD per 1M tokens for the admin cost estimate when the model is not built in |

**Stripe in one step.** `STRIPE_SECRET_KEY=sk_test_... APP_URL=https://okifit-stage.okimonkey.com node scripts/stripe-setup.mjs` creates the product, the three prices, the webhook and the customer portal, and prints the variables for Coolify. Run it again with the `sk_live_` key when going live.

**End-to-end tests.** `node e2e/mocks.mjs &` starts local stand-ins for the AI, Stripe and SMTP; `bash e2e/server.sh &` starts the app wired to them; `python3 e2e/run.py` (needs Playwright for Python) then walks through 23 flows in a real browser: onboarding, workouts, food logging, sync between two devices, email verification and password reset, AI and quota, checkout, family plan, barcode, admin, layout at 360 px in Chinese, offline. `E2E_BASE=https://your-domain python3 e2e/run.py guest` runs the account-free flows against a live site.

**Choosing a cheaper photo model.** Before changing `AI_VISION_MODEL`, measure it on your own photos:
put meal photos and a `labels.csv` (`file,kcal,protein`) with the real values in a folder and run
`AI_API_KEY=... node server/eval-food.mjs ./photos`. It prints the average calorie error, how many
photos were within 20%, speed and cost per photo for each model and detail level. The admin page
shows the actual AI spend of the last 30 days.
| `VITE_API_BASE` | Build-time, native apps only: the deployed server URL |

## Docker / Coolify

- Recommended: Docker Compose build pack with `docker-compose.yml` (named volume for `/data`, service `fitflow`, port `3000`)
- Or Dockerfile build pack · container port `3000` · health check `/healthz` · **mount a persistent volume at `/data`**, otherwise accounts and synced data are lost on redeploy
- Set the AI variables in the environment (never commit keys)

## iOS and Android

```bash
VITE_API_BASE=https://your-domain npm run native:sync
npm run native:open:ios       # or native:open:android
```

`native:add:ios` / `native:add:android` create the native folders the first time. App ID: `com.okimonkey.okifit`. See `STORE_RELEASE.md`.

## Health disclaimer

okifit is not a medical device. Calorie targets, BMI, AI estimates and coaching are general information, not medical advice. Targets include safety floors (1,200 kcal women / 1,500 kcal men, no faster than ~1% body weight per week).

## Payments (Stripe)

1. In Stripe, create a product "okifit Pro" with two recurring prices: $9.99/month and $59.99/year. Copy their Price IDs.
2. Add a webhook endpoint `https://<your-domain>/api/stripe/webhook` with events `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`. Copy the signing secret.
3. Enable the Customer Portal (Settings → Billing → Customer portal) so users can cancel and update cards, and turn on trial-ending reminder emails.
4. Set the `STRIPE_*` variables and redeploy. Test with Stripe test mode keys first.

The yearly plan gets a 7-day trial for accounts that have never had one. Deleting an account cancels its subscription immediately. iOS/Android subscriptions use RevenueCat with native store pricing, purchase/restore controls, and server-verified Pro access. Configure store products and RevenueCat before enabling them (see STORE_RELEASE.md).

## Community and native subscriptions (4.5)

- `/community`: workout milestones, system sharing (clipboard fallback on desktop), 30-day invite attribution, and an opt-in weekly consistency leaderboard. Only public nicknames and training days are shown. Scores are self-reported, one day per UTC date; no cash rewards. Account deletion removes invitations, public profile and subscription cache.
- Native `/pro`: RevenueCat offerings, purchase, restore and retry verification. Web continues to use Stripe. Native users never fall through to the web checkout screen.
- Server verifies RevenueCat subscriber state; client-provided entitlement flags are never accepted. Configure `REVENUECAT_SECRET_KEY` (v1 server key), the two public SDK keys, `REVENUECAT_ENTITLEMENT=pro`, and `REVENUECAT_WEBHOOK_SECRET`. Webhook: `/api/revenuecat/webhook`, authorization `Bearer <secret>`. Sandbox access is disabled in production.
- AI defaults to OpenRouter (`https://openrouter.ai/api/v1`, `openai/gpt-4o-mini`). Set `AI_API_KEY`; choose a vision-capable `AI_VISION_MODEL` for photos. Validate real model results before public launch.
- `scripts/stripe-setup.mjs` uses an isolated OkiFit portal configuration. Save its `STRIPE_PORTAL_CONFIGURATION` along with the price and webhook settings.
- Checks: `npm run check`; server feature tests cover opt-in, deduplicated scoring, referral ownership, account deletion, provider-backed entitlement refresh, expiry and sandbox rejection. Passing mocks does not establish successful live payments or store approval.

## Daily actions and family habits

The Today page combines existing day-specific nutrition targets and recovery signals with three actionable cards. Users preview a one-session time/equipment adaptation before starting. A workout snapshot is saved with the local active session, so refresh/resume preserves exercises and sets without changing the weekly plan or earlier logs. A training gap suggests a shorter restart; it never subtracts calories or stacks missed sessions. Unknown custom exercises are omitted when changing equipment because compatibility cannot be verified. Bodyweight options may require a stable support or pull-up bar, as named in the exercise guide.

`/family` requires an active family subscription plus each participant's explicit opt-in. Shared shopping items, dated workout invitations and voluntary challenges sync through authenticated `/api/family/board`. No diary, weight, chat or workout history is shared. Responses are aggregate counts; each user can see and undo their own response. Challenges count at most one check-in per person per UTC day. Leaving erases that user's shared items and responses. Removing a member immediately revokes access and consent and removes their contributions. A re-invited member must join again. Subscription expiry denies access; retained shared items become available again upon renewal. Boards are limited to 100 items and refresh every 30 seconds while visible.

Validation: `npm run check`; `python e2e/daily_family.py` (requires Playwright Chromium, optional `E2E_CHROMIUM` executable). The browser test starts an isolated local server/database and never accesses live billing.

## Goal achievement cards (4.6.0)

Open **Progress → Goals & share cards** to log weight/body-fat measurements, set goals and export achieved-goal PNGs. BMI is computed from height/weight; body fat requires a recorded measurement. Sharing defaults to hiding numbers and elapsed time. Signed-in users get their referral URL in the QR code. See [release notes and promotion readiness](RELEASE_4.6.0.md) for acceptance results and remaining launch work.

## Operations dashboard (4.7.0)

`/admin` includes users, suspension/restoration (does not cancel billing), audit history, real collected Stripe invoice/refund records, invitation/campaign attribution, configuration checks and a studio overview. Configure `ADMIN_EMAILS`, `SMTP_URL`, `MAIL_FROM` and `APP_URL`. Administrators must complete an emailed **password reset**, which proves mailbox ownership and revokes previous sessions. Merely registering an allowlisted email cannot grant admin access. Credentials and reset links are never logged when email is disabled.

Enable Stripe events `invoice.paid` and `charge.refunded` on the existing OkiFit webhook in addition to existing checkout/subscription events. Payment history starts on deployment; it is not backfilled, does not include native-store receipts, and is not an accounting or payout report. Refund totals are cumulative per charge updated during the period. Currencies remain separate.

Campaign URLs accept `utm_source`, `utm_medium`, `utm_campaign` (letters, digits, `_`, `-`, `.`, maximum 80 characters). First-touch browser attribution lasts 30 days; paid conversion requires a collected Stripe receipt. Referral and campaign metrics count registrations, not estimated clicks.

The studio overview contains OkiFit business metrics and website reachability for the fixed owned-app catalog. Other apps explicitly show “Not connected” until their own adapters are implemented. This release does **not** implement or deploy adapters to other repositories. `STUDIO_CONNECTORS_JSON` maps catalog IDs to `{ "token": "..." }`. An adapter must serve `GET /api/studio/metrics`, check a random bearer token with at least 32 characters, and return nonnegative integer `users`, `active30d`, `pro`. Origins are fixed in `server/studio.mjs`; redirects are not followed with tokens. Never expose tokens or personal health records to the browser or other apps. OkiFit provides the same endpoint when `STUDIO_METRICS_TOKEN` is configured.

Configuration checks only detect presence. Confirm email delivery, real device/store purchases, account deletion, backup restore, public legal information and store approval before declaring a native-store release ready.
