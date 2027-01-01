# Release gate · com.okimonkey.okifit

## Local verification

Run npm ci and npm run check using Node 24. With Python Playwright and Chromium installed, start node e2e/mocks.mjs and bash e2e/server.sh in separate shells. Use fresh temporary data. Run E2E_OUT=/tmp/fit-qa python3 e2e/run.py release. The CSV maps screenshot filenames to resolved routes. Check /workouts/full-a-1 → /train/full-a-1 and /missing → /. Login in a second browser checks web access only. All providers are local mocks. Production smoke uses python3 scripts/smoke-production.py, GET only. Never point e2e at production.

## Stripe isolation needed

Create a separate staging hostname, dedicated empty DATA_DIR and volume, test mail sink and test accounts. No production secrets, users or webhooks. Set APP_URL, server-only STRIPE_SECRET_KEY in test mode, three test STRIPE_PRICE_MONTHLY/YEARLY/FAMILY values in USD (999/5999/8999 cents), test portal cancellation settings and STRIPE_WEBHOOK_SECRET for staging /api/stripe/webhook. Leave STRIPE_API_BASE unset. Block startup if the server key is live or the volume is shared. Confirm Stripe dashboard test mode, test prices and matching webhook destination before checkout.

Set FIT_STRIPE_SANDBOX=1 and APP_URL to a dedicated HTTPS origin such as https://okifit-stage.okimonkey.com (example, not deployed). Use a separate service and newly created volume, never the production volume. On startup the guard checks the test key, distinct price IDs, webhook secret, portal ID and staging-only origin; blocks a nonempty unmarked volume and writes a staging-origin marker on first start. It refuses to open that volume without sandbox mode, and webhook verification rejects live/missing livemode. Disable AI, outbound mail, RevenueCat, comped Pro and Studio credentials for this payment-only run. Verify the actual Stripe price amounts, portal, test-account isolation and volume mount independently. The marker cannot prove that later manual volume copying is safe.

Exercise checkout abort, decline, challenge, success and replay of checkout.session.completed plus customer.subscription.created/updated/deleted. Correlate event IDs with /api/me and a second login. Cover family invitation and removal, trial once only, end-of-term cancellation, expiry, renewal failure and refund. Verify no entitlement leaks across accounts. Keep only redacted IDs and outcomes. No real card or live charge. Apple/Google restore requires independent sandbox purchases and RevenueCat per STORE_RELEASE.md.

## Signing checklist

1. Use a clean checkout, record git rev-parse HEAD and verify version 4.7.0, Android code 40700 and store build number availability. Use JDK 21 and Android SDK 36.
2. Run VITE_API_BASE=https://okifit.okimonkey.com npm run build then npx cap sync android and (cd android && ./gradlew :app:bundleRelease). Run python3 scripts/verify-aab.py android/app/build/outputs/bundle/release/app-release.aab "$(git rev-parse HEAD)". An empty signatureFiles array means unsigned.
3. Use the registered upload key via a secure signing job or Android Studio. Keep unsigned and signed files separate. Verify signed AAB with jarsigner -verify -verbose -certs and compare keytool -printcert -jarfile SHA-256 certificate fingerprint with Play. Re-run verify-aab.py on the signed file and record its new SHA-256. Validate via bundletool and smoke-test an internal install before rollout.
4. iOS uses the same native build origin, then npx cap sync ios. Verify team, App ID, HealthKit entitlement, usage strings, version/build and distribution profile. Archive Release in Xcode, check Organizer privacy report including SDKs, validate code signature, export and record IPA SHA-256. Verify on TestFlight before submission.

## Privacy review draft

Account email, optional name, user ID, health and fitness records, shared content, AI requests and purchase state are for app functionality. Guest records stay local. Account sync can include imported weight. Health reads are limited to weight, steps, sleep, resting heart rate and HRV. Confirm the merged manifest and test individual denial and revocation. No health writes or ads. Optional diagnostics are off by default. Review analytics linkage, processor retention (AI photos, text, voice), payment processors, SDK disclosures and shared challenge data before completing both console questionnaires. Verify account deletion and subscription cancellation separately. Check the published policy, terms and operator identity against the candidate after rollout.
