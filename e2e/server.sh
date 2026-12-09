#!/usr/bin/env bash
# Start the app on :3300 wired to the local mocks (run `node e2e/mocks.mjs` first). Fresh data every time.
set -e
cd "$(dirname "$0")/.."
DATA=${E2E_DATA:-$(mktemp -d)}
export PORT=3300 DATA_DIR="$DATA" APP_URL=http://127.0.0.1:3300 \
  AI_BASE_URL=http://127.0.0.1:3399/v1 AI_API_KEY=e2e-key AI_MODEL=gpt-4o-mini AI_VISION_MODEL=gpt-4o-mini \
  SMTP_URL=smtp://127.0.0.1:2525 MAIL_FROM="Oaki Fit <hello@e2e.test>" \
  STRIPE_API_BASE=http://127.0.0.1:3398/v1 STRIPE_SECRET_KEY=sk_test_e2e STRIPE_WEBHOOK_SECRET=whsec_e2e \
  STRIPE_PRICE_MONTHLY=price_m STRIPE_PRICE_YEARLY=price_y STRIPE_PRICE_FAMILY=price_f \
  ADMIN_EMAILS=admin@e2e.test LEGAL_NAME="E2E Fitness LLC" LEGAL_ADDRESS="1 Test St" SUPPORT_EMAIL=help@e2e.test \
  FREE_AI_WEEKLY=5 PRO_AI_DAILY=50 AUTH_RATE_LIMIT=500
exec node --disable-warning=ExperimentalWarning server/index.mjs
