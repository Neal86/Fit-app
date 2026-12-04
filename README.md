# FitFlow

FitFlow is an all-in-one fitness app for Web, iOS and Android: a personalised training plan, set-by-set workout logging with progressive overload, nutrition tracking with AI meal recognition, weight trends, and an AI coach that closes the loop every week. One React/TypeScript codebase, packaged for mobile with Capacitor, served by a small Node API.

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

**Platform**
- Local-first: works fully offline without an account
- Optional account: cloud backup and multi-device sync with conflict-safe merging; account deletion in-app
- Metric and imperial units, reduced motion, workout reminders (native), JSON export/import (merge or replace)
- PWA with offline app shell; Capacitor iOS/Android with safe areas, back button, haptics, local notifications

## Architecture

```
src/            React app (Vite)
  lib/          Pure logic: training, nutrition, progress, storage/merge, API client
  pages/        Today, Train, Workout session, Food, Progress, Coach, Profile, Onboarding
server/         Node 22+ HTTP server, no runtime npm dependencies
  index.mjs     Auth, sync, AI proxy, barcode lookup, static hosting with gzip and security headers
  ai.mjs        OpenAI-compatible chat client and prompts
  db.mjs        Built-in SQLite (node:sqlite)
```

The server stores users, hashed sessions and one JSON state document per user (optimistic versioning; the client merges on conflict). AI keys stay on the server; the app never sees them.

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

`native:add:ios` / `native:add:android` create the native folders the first time. App ID: `com.fitflow.app`. See `STORE_RELEASE.md`.

## Health disclaimer

FitFlow is not a medical device. Calorie targets, BMI, AI estimates and coaching are general information, not medical advice. Targets include safety floors (1,200 kcal women / 1,500 kcal men, no faster than ~1% body weight per week).
