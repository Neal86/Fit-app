# OkiFit: release candidate preflight 2026-12-15

Source base: 9e04e3e713a71c546ea6e4b1759554909fe69f30

Scope: documentation-only candidate, not approved store content, not merged, not submitted.

## Draft store description
Track workouts, meals and fitness progress in one place.

## Build identity and signing
Android com.oakifit.app 4.7.0 (40700); iOS same; iOS Automatic; Android upload signing not verified.

## CI classification
Run 49599773845 check success, 8 steps; not a signed native store build.

## Privacy and data safety review
PRIVACY.md, public/privacypolicy.html, ios/App/PrivacyInfo.xcprivacy read at source SHA. Reconcile health/activity/weight, AI provider prompts, microphone/camera, account deletion, retention, purchase/restore and analytics with runtime/SDK. Determine health-app declaration and organization eligibility. Do not claim medical benefit; no final disclosure submitted.

Data safety and App Privacy fields remain provisional. Record each data category, purpose, whether collected/shared/linked/tracking, optionality, encryption, deletion and retention after checking actual SDK and server flows. Do not submit a policy that diverges from the final signed build.

## Store assets plan
17 matching assets; reuse verified icons but capture native dashboard, workout, meal, progress and privacy/consent views using fictional QA data; validate sizes.

## Account and submission gates
Target legal entity Swallow Technology, subject to verified legal name and approved organization conversion/enrollment. Current Google personal account has physical-device/phone verification incomplete, no app ownership evidence. If new personal account rules apply (created after 2023-11-13), 12 testers opted in continuously for 14 days per app and production-access approval; confirmed organization account is not subject to that specific new-personal-account rule. Apple account/Team, app records, Paid Apps Agreement, tax and banking unverified. Owner alone performs ID, DUNS, payment, contracts, store submission. Emulator is not account-device verification.

## Acceptance before commercial distribution
Validate signed AAB and Apple archive/certificate public fingerprints against actual store records; install same build on real devices; capture final store assets; reconcile disclosures and legal/support URLs, accessibility and review requirements. Do not include passwords, keys, tax or bank details in repository.
