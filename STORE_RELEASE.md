# okifit Release Guide

okifit uses one React/TypeScript codebase for Web, iOS, and Android through Capacitor.

## Shared production build

```bash
npm install
npm run build
```

## Generate or refresh native projects

Native apps talk to the deployed server, so set its URL at build time:

```bash
VITE_API_BASE=https://okifit.okimonkey.com npm run native:sync
```

For a new checkout where native folders are not present yet:

```bash
npm run native:add:ios
npm run native:add:android
npm run native:sync
```

## Open native projects

```bash
npm run native:open:ios
npm run native:open:android
```

The iOS target opens in Xcode and the Android target opens in Android Studio.

## Application identity

- App name: okifit
- Bundle / application ID: `com.oakifit.app`
- Web output: `dist`
- iOS deployment target: use the current Capacitor-supported minimum
- Android target SDK: use the current Google Play requirement at release time

## Required owner-provided release credentials

Public store publication requires credentials that cannot be stored in source control:

- Apple Developer Program account and distribution certificate
- App Store Connect application record and provisioning profile
- Google Play Console account and Android upload signing key
- Final legal business name, support email, privacy-policy URL, and store contact details
- Final screenshots, store descriptions, pricing, territories, and age-rating answers

## Store privacy declaration

Data is stored on the device by default. With an optional account, fitness and nutrition data is synced to your server; AI features send a profile summary, messages and optional meal photos to the configured AI provider (see `PRIVACY.md`). Declare in App Store Connect / Google Play Data safety:

- Health & fitness data, and email address: collected, linked to the user, used for app functionality, not used for tracking
- Photos: processed only when the user analyses a meal, not stored
- In-app account deletion is available (Profile → Delete account), as both stores require

Add to the native projects before submission:

- iOS `Info.plist`: `NSCameraUsageDescription` ("Used to photograph meals and scan food barcodes") and `NSPhotoLibraryUsageDescription`
- Android: camera permission is requested by the WebView file picker; local notifications need `POST_NOTIFICATIONS` on Android 13+ (added by the plugin)

Replace the contact placeholder in `PRIVACY.md` before submission.

## Web / Coolify

Google Play account deletion URL: `https://okifit.okimonkey.com/delete-account`.

Use the included Dockerfile, expose port `3000`, use `/healthz` as the health endpoint, and mount a persistent volume at `/data`. Configure AI with `AI_BASE_URL`, `AI_API_KEY` and `AI_MODEL` (see `.env.example`).

## Native setup included in the repo (v4.1)

- iOS: HealthKit entitlement (`App/App.entitlements`), usage strings for Health, camera and photos (English/Chinese), localizations en + zh-Hans. Enable the **HealthKit** capability for the App ID in the Apple Developer portal before archiving.
- Android: `minSdkVersion 26` (Health Connect), camera permission, cleartext traffic disabled, Health Connect privacy policy page at `assets/public/privacypolicy.html` (served from `public/privacypolicy.html`, also at `/privacypolicy.html` on the web).
- Google Play: declare Health Connect read access for Weight and Steps in the Play Console health apps declaration.
- Native builds must point at an **HTTPS** server: `VITE_API_BASE=https://… npm run native:sync`.

## Store subscription setup (4.5)

1. Create monthly and yearly subscriptions in App Store Connect and Google Play for `com.oakifit.app`. Set pricing and territories in the stores.
2. Add both apps to RevenueCat, connect store credentials, and attach the products to entitlement `pro` and the current offering. Use the “keep with original App User ID” restore-transfer policy for this account-based app.
3. Put v1 server secret and iOS/Android public SDK keys in the server environment; never bundle the secret. Configure webhook `/api/revenuecat/webhook` with `Authorization: Bearer <REVENUECAT_WEBHOOK_SECRET>`.
4. Test sandbox purchases on an isolated staging backend with `REVENUECAT_ALLOW_SANDBOX=1`. Verify purchase, restore on another device, cancellation, expiry, refund, logout/account switching and double-subscription prevention. Production keeps sandbox disabled.
5. Native builds use `VITE_API_BASE=https://okifit.okimonkey.com`; CI now sets this when building the shared bundle.
6. Account deletion does not cancel store subscriptions; the UI reminds users to cancel in their Apple/Google account first.

Local web/API checks do not prove store sandbox transactions, physical-device HealthKit/Health Connect access, signing, or App Store approval. These require the connected developer accounts and device testing.
