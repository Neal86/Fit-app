# OkiFit 4.6.0 — Goal achievement sharing

Release date: December 10, 2026 (America/Los_Angeles).

## Included

- BMI calculated as kilograms divided by squared height in meters. BMI is never presented as measured body fat.
- Weight, BMI, measured body-fat and cumulative workout targets. Existing profile weight targets are recognized when logged evidence exists.
- Body-fat entries explicitly labeled as manual measurements or entered device readings. No new automatic body-fat device integration is claimed.
- Achievement prompts on Today and editable PNG previews on Progress. Values, chart and elapsed time default to hidden; optional photos are processed locally.
- PNG download, web file sharing where supported, and Capacitor file sharing through the system share sheet. Downloads remain available when web file sharing is unsupported.
- Referral QR codes contain only a destination URL and invitation code, never fitness data. Existing referral signup attribution is reused.
- New record collections support cloud sync, deletion and backup import/export. Photos are not included in backups. Native build versions are 4.6.0 / 40600.

## Validation

- `npm run check`: lint, 52 frontend tests, 19 server tests, production build.
- `E2E_CHROMIUM=/tmp/chromium python e2e/goals_share.py`: real local API and browser; creation and achievement of BMI/body-fat goals, persistence, EN/ZH 360px layout, PNG export, hidden-value payload, and a fresh referral signup.
- Optional `QR_DECODER_PATH` points to a local jsQR build to independently decode the rendered QR and compare its destination with the share URL.
- Web Share payloads are intercepted in the browser test; no social media content is published. Real iOS/Android share-sheet and individual social-app compatibility still require device acceptance.
- Capacitor Android/iOS sync completed. This does not constitute signed native binaries or App Store/Google Play publication.

## Promotion readiness

Ready for controlled web trials: core goal-to-card-to-invitation-to-registration flow, private data controls, and aggregate card share/download counters.

Before broad acquisition or paid advertising:

1. Configure and test SMTP verification and password reset. Production startup currently reports mail off.
2. Set legal operator/contact configuration and admin account. Production startup currently reports legal NOT SET and admins 0.
3. Complete a permitted real billing lifecycle acceptance (payment, entitlement, renewal/cancellation/refund as applicable). Stripe checkout/webhook integration is configured, but prior checks did not include an actual charged card.
4. Complete native RevenueCat/store configuration, signing, device sharing acceptance and store review before promoting downloadable apps. Production native billing configuration currently reports disabled.
5. Add campaign/landing-page and referral-to-paid conversion reporting before optimizing advertising spend. Existing attribution counts referred registrations, not complete paid campaign ROI. Share counters are handoffs/downloads, not verified public posts.

Earlier Duo/Squad pricing and free squad/challenge invitation proposals remain separate from this release; existing billing prices and family entitlements are unchanged.
