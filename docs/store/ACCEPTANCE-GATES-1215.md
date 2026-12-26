# OkiFit 4.7.0 — release gate packet, 2026-12-15 (PST)

Release tested: d9b20acef10337f889e303ae7e749633349e7032. Package com.oakifit.app, version 4.7.0, build 40700. This packet does not authorize a charge, DNS edit, external share, account identity check, or store submission. Previous merge/deployment evidence: core 24/24, challenges 7/7, PWA 15/15, production GET 36/36. No new production release is needed for these operator-only files.

## FIT-04 — DNS and transaction mail

Read-only query against 1.1.1.1 on 12/15. Do not touch the root MX records:
| Host | Type | Current | Proposed / action |
|---|---|---|---|
| @ | TXT | v=spf1 include:spf.efwd.registrar-servers.com ~all | If Zoho confirms its US SPF include, replace the *single* existing SPF with v=spf1 include:spf.efwd.registrar-servers.com include:zohomail.com ~all; do not add a second SPF. If SES is used exclusively with custom MAIL FROM, keep root SPF unchanged and configure bounce below. |
| @ | TXT | zoho-verification=zb93119238.zmverify.zoho.com | Preserve |
| @ | MX | eforward1.registrar-servers.com (10), eforward2.registrar-servers.com (10), eforward3.registrar-servers.com (10), eforward4.registrar-servers.com (15), eforward5.registrar-servers.com (20) | Preserve all five unchanged |
| _dmarc | TXT | NXDOMAIN | v=DMARC1; p=none (monitor only; no rua until reporting mailbox verified) |
| bounce | MX | NXDOMAIN | 10 feedback-smtp.us-east-2.amazonses.com (conditional: SES us-east-2 and bounce.okimonkey.com custom MAIL FROM confirmed) |
| bounce | TXT | NXDOMAIN | v=spf1 include:amazonses.com ~all (same condition) |
| account-generated DKIM CNAMEs | CNAME | no exact names known | Copy all 3 exact host/value pairs from SES Identity DNS table; names and destinations may depend on region. Never fabricate values. |
| okifit-stage | DNS | TXT/MX NXDOMAIN; confirm A/AAAA/CNAME before creating staging | separate HTTPS app; DNS request separately; no production record changes |

For Namecheap host column use @, _dmarc, bounce, and the exact relative DKIM host labels from AWS. MX priority 10 on the bounce subdomain only. TTL use provider default or 30 minutes where allowed. Verify AWS account/region/identity and confirm DKIM signing + custom MAIL FROM success; SES account sandbox recipients/production sending eligibility are separate. ALI AWS CLI unavailable; no account-generated records inspected. User logs in, opens SES > Verified identities > okimonkey.com > Authentication, chooses intended region and custom MAIL FROM, copies exact DKIM entries (not credentials), confirms DNS edits separately. Historical Zoho-delivered reset reached Gmail with final SPF softfail and DKIM pass; ARC/intermediate pass does not count.

After approved configuration: query TXT/MX/CNAME via two public resolvers; compare five MX priorities before and after; send a registration verification and password-reset message only to a dedicated controlled test mailbox, without logging tokens. Receiver exports original .eml locally using Show original (do not upload entire raw mail). Run:
```
python scripts/mail-header-acceptance.py verification.eml --envelope-domain bounce.okimonkey.com
python scripts/mail-header-acceptance.py reset.eml --envelope-domain bounce.okimonkey.com
```
For verified root-envelope Zoho use --envelope-domain okimonkey.com. For other receiving providers explicitly select their actual trusted authentication-results service ID; script requires top header, exact From support@okimonkey.com, aligned SPF/DKIM and DMARC passes; fail closed if header parser cannot determine. Manually confirm receipt time, HTTPS host/link validity, delivery to inbox, no spam, first use works, reuse/expired fails, old password/session rejected and new login works; retain only redacted outcome, no reset link, headers containing personal email/IP, or secret. Script self-test only uses fabricated headers.

Sources: https://www.zoho.com/mail/help/adminconsole/spf-configuration.html ; https://docs.aws.amazon.com/ses/latest/dg/mail-from.html ; https://docs.aws.amazon.com/ses/latest/dg/creating-identities.html

## FIT-02/03 — physical device
Prerequisite: signed same-version install on a dedicated Android/iPhone, synthetic QA account/sample data, USB debugging/trusted device; no sharing to any external destination. Android on Windows: find serial with adb devices -l (SDK platform-tools may be used by full path); run:
```
python scripts/native-device-qa.py --platform android --device SERIAL --adb C:/Android/sdk/platform-tools/adb.exe --run --out native-android-qa.json
```
On macOS list devices with xcrun xctrace list devices, then:
```
python3 scripts/native-device-qa.py --platform ios --device UDID --run --out native-ios-qa.json
```
Runner rejects emulator/unauthorized/offline candidates, confirms installed package (iOS version/build and signature must also be checked manually), records 13 human-observed items, requires local redacted evidence reference for pass. Without --run it checks physical-device preconditions only. No install, health-data extraction, screenshot upload, or external share automated. Test both platforms independently; synthetic sample only. If a category is unavailable, block, do not mark pass. Native health policy: 30 days weight/steps, 21 days recovery; no writing to Health. Apple read permission may be deliberately opaque, so no granted/denied claim based on API status alone; inspect imports and OS UI. Distinguish app account cloud weight sync from local-only steps/recovery and private share-card options.

## FIT-05 — isolated Stripe test mode

Create a separate service with dedicated HTTPS origin (example https://okifit-stage.okimonkey.com) and new empty named data volume; independent test account and no production database, secrets, destinations, AI, SMTP, comped accounts, studio metrics or RevenueCat. Owner confirms actual mount identity before starting. App guard writes .okifit-stripe-sandbox marker on first startup; never manufacture marker. Set FIT_STRIPE_SANDBOX=1, APP_URL, absolute DATA_DIR, STRIPE_SECRET_KEY (sk_test_ or restricted rk_test_ with read/write permissions as necessary for app), STRIPE_PRICE_MONTHLY (USD 999 cents per month), STRIPE_PRICE_YEARLY (5999 cents per year), STRIPE_PRICE_FAMILY (8999 cents per year), STRIPE_PORTAL_CONFIGURATION (test bpc_), STRIPE_WEBHOOK_SECRET (test whsec_). STRIPE_API_BASE must be unset. Set STRIPE_SANDBOX_WEBHOOK_ENDPOINT_ID (test we_) for this read-only preflight only. Confirm test account in dashboard, test products/portal/webhook. Test cancellation at period end. Webhook URL /api/stripe/webhook; include checkout.session.completed, customer.subscription.created/updated/deleted, invoice.paid, charge.refunded, invoice.payment_failed. Existing setup script only registers four core events and supports live/write; do NOT run it as a read-only or sandbox-safe shortcut. Explicit setup in dashboard test mode only. Ledger handles invoice.paid/payment_succeeded and charge.refunded; subscription status comes from subscription events, refund alone isn't entitlement revocation. Confirm refund policy and test refund + cancellation separately; if account remains active after refund alone, report the observed state, not a fabricated revoke. No changes to production tax controls; obtain tax decision before testing checkout amounts, renewals and upgrades.

Run from the isolate with env already set securely (not shell history/chat):
```
node scripts/stripe-sandbox-preflight.mjs
node scripts/stripe-sandbox-preflight.mjs --check-api
```
First reads local configuration and marker; second GETs only Stripe's official API test objects (3 prices, portal and webhook). No checkout, payment, or mutations. No real credentials in repository. Only explicitly connected sandbox can meet gate.

| ID | Action (dashboard test mode/isolated app) | Pass evidence |
|---|---|---|
| T01 | Guest -> login -> choose monthly then abandon Checkout | exact price USD, cancel returns, no entitlement |
| T02 | Checkout decline, then authentication challenge, abort | no Pro on failure/abandon; errors recoverable |
| T03 | Test success monthly | test session/client reference, signed livemode=false event 2xx, Pro A, no Pro B |
| T04 | Annual trial, second attempt | eligible trial only once; no paid claim until actual test invoice; amount/interval match |
| T05 | Open Portal as A | only A customer, correct return URL; B cannot access A |
| T06 | End-of-period cancel via Portal | cancel_at_period_end true, remains through paid period, expires/revokes afterwards |
| T07 | Undo cancellation before expiration | active stays, no duplicate billing, verify event and status |
| T08 | Test clock renewal for bound test customer where supported | test invoice amount paid + subscription period extends; if clock cannot attach app-created customer, report and exercise naturally/test-supported path |
| T09 | Renewal decline / payment failure | failed invoice, correct status/entitlement until policy-defined expiry, not grant from failed payment; recover with test payment |
| T10 | Refund test charge via dashboard | refund recorded once; amount correct; then cancel/expire if required, confirm entitlement state separately |
| T11 | Resend signed test events, late older events | idempotency, no double revenue/refund/entitlement resurrection |
| T12 | Family plan: invite/accept/remove B, C | allowed member limits, B removed loses inherited access; unrelated account isolated |
| T13 | A logs out, B logs in, A portal link/account access attempted | B no A subscription/portal data; separate customer; no prod data |
| T14 | Reconcile test-only ledger | invoice/refund sums, dedup event IDs, redact identifiers, no production charges |
| T15 | Check guest/Pro no ad network, AI consent/diagnostics opt-out | no ads, consent state accurate, web test only |
| T16 | Close/expire test subscriptions; cleanup test accounts under isolated volume only | no live billing/customer records touched |

Use Stripe's documented test payment methods in test mode only; no real card. Capture redacted checkout/portal screen plus test event ID suffix, delivery code, entitlement before/after, invoice/refund amount and test-mode proof. No real card or real customer. Separate native RevenueCat, Apple and Google sandbox purchases/restore/cancellation/refund, not assumed from Stripe.

Sources: https://docs.stripe.com/testing ; https://docs.stripe.com/billing/testing ; https://docs.stripe.com/customer-management

## FIT-06 — store material and signature gate

Run on N20630:
```
python scripts/store-preflight.py C:/Users/Administrator/okifit-stripe-guard-1215/android/app/build/outputs/bundle/release/app-release.aab d9b20acef10337f889e303ae7e749633349e7032
```
Source binding requires production HTTPS URL, embedded exact commit, entry asset hash, index link; CRC and manifest existence checked. Existing unsigned bundle cannot be published. For bundletool (verified official release JAR) use:
```
java -jar bundletool.jar validate --bundle=app-release.aab
java -jar bundletool.jar dump manifest --bundle=app-release.aab --module=base
```
Review manifest package/build, target SDK, read health permissions and no health WRITE permissions. For signing, use the existing registered Play upload key, never create replacement before confirming Play record. JDK compatible with build; use Android Studio secure signing or prompted command (no password flags):
```
jarsigner -keystore PATH_TO_REGISTERED_UPLOAD_KEY -signedjar app-release-signed.aab app-release.aab UPLOAD_ALIAS
jarsigner -verify -verbose -certs app-release-signed.aab
keytool -printcert -jarfile app-release-signed.aab
python scripts/verify-aab.py app-release-signed.aab d9b20acef10337f889e303ae7e749633349e7032
java -jar bundletool.jar validate --bundle=app-release-signed.aab
```
Compare SHA-256 upload certificate to Play console, archive signed digest separate from unsigned; actual internal install (not submission). iOS on Mac: Apple team/account, App ID HealthKit entitlement, correct provisioning, Xcode Release archive -> Validate App, inspect archive privacy report, confirm app identifier/version/build, certificate/entitlements and source linkage; record signed archive/export SHA-256. No upload/submission until user.

Gallery draft from docs/store/README.md: today, train, workout, active, nutrition, progress, EN and ZH. Six existing images are sample web captures, not native screenshots. Recapture each of six from signed app, actual UI and synthetic data. Google Play 2–8 phone images, 320–3840 px each side, max 8 MB, longest/shortest side at most 2.3, 9:16 portrait recommended (1080x1920), JPEG/24-bit PNG no alpha, 1024x500 feature graphic; 512x512 32-bit RGBA PNG store icon <=1024 KB (use docs/store/play-icon.png, a format-only conversion of the existing icon). Add required large-screen captures if targeting those devices. Apple 1–10 screenshots for each required device/locale; choose large Dynamic Island 1320x2868 or 1290x2796 or 1260x2736; alternatively fallback large Face ID 1284x2778 or 1242x2688 where accepted. If iPad supported, 13-inch 2064x2752 or 2048x2732 required. No resizing web screenshots to masquerade as native. Verify device family in Xcode. No alpha on Apple 1024 square icon. Review text and locale screenshot consistency, rating, category, reviewer credentials, privacy links, account deletion, subscription terms, no real user data.

### Store privacy/Data safety draft — code/policy mapping
Not final console declaration: controller legal name/address, provider retention/processing, SDK archive report and account-specific answers require confirmation. For optional off-device data, mark collected even when optional; distinguish user-initiated sharing and processors when assessing Google definition of sharing; do not assert exemption without agreement evidence.

| Data | Source / scope | Apple draft linked / purpose | Play draft |
|---|---|---|---|
| email/name/account ID | optional cloud account, verified email, display name; hashed password | linked, app functionality | collected optional, account management/security |
| health/fitness weight/BMI, logs, nutrition, body-fat, exercise, sleep check-ins | cloud account; guest local; imported weight synced like manual | linked, app functionality | collected optional, app functionality; sensitive health/fitness |
| steps, Health Connect/HealthKit sleep, resting HR, HRV | on-device only per policy, optional reads | no off-device collection if verified | not collected if local-only verified; disclose health permissions even if local |
| purchase history and customer reference | Stripe web; native RevenueCat/store when enabled | linked, app functionality | collected optional; financial/purchase history; verify processor sharing; card number not stored by app |
| photos / text / other user content | opt-in AI meal images/requests; AI profile summary/training context; retention to confirm | linked where applicable, app functionality | optional collected/transmitted; processor status/retention pending; goal-card photo local only |
| voice | OS/browser recognition, app receives resulting text; provider audio handling pending | verify audio data collection/SDK; text user content | verify audio category/provider, not blanket microphone claim |
| barcode | sent to Open Food Facts; user-contributed product labels visible to others | verify collection/linkage; functionality | disclose user-initiated/processor data as applicable; no name/email in labels |
| private challenge/invite | account membership, rankings, chosen sharing | linked, functionality | collected; user-directed sharing; verify audience/access |
| optional diagnostics | event counts/error categories, version, opt-in; ops counters separate | product interaction/crash data, analytics, verify not linked | optional app activity/diagnostics; confirm IDs, retention |
| security/operational logs | essential server operation; review IP/session/rate-limit fields | verify linkage and purposes | verify device/other IDs and security retention |
| ads/tracking/location/contacts | no advertisements or tracking per policy, no location/contacts; confirm actual SDK report | tracking no pending SDK review | no ads pending SDK/network verification |

Policy /privacypolicy.html; terms /terms.html; deletion /delete-account; support support@okimonkey.com. Policy says 14-day snapshots, deleted accounts roll out of backups; cloud delete immediate live records, local data stays until reset, store subscriptions separately cancelled. App privacy manifest includes health/fitness, account IDs, purchases, user content, photos, diagnostic events; archive-level SDK report pending. Data encryption in transit HTTPS; deletion available; final declarations require verified processor retention, recipient/share exemptions, actual legal operator & rating. Health Connect reads only Weight, Steps, Sleep, Resting Heart Rate and HRV; no advertising or marketing based on health. Content general fitness, not medical diagnosis.

Sources: https://support.google.com/googleplay/android-developer/answer/9866151 ; https://support.google.com/googleplay/android-developer/answer/10787469 ; https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications ; https://developer.apple.com/app-store/app-privacy-details/ ; https://developer.apple.com/app-store/review/guidelines/
