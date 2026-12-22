# okifit Privacy Policy

Effective date: December 5, 2026

okifit is a local-first fitness application. You can use it fully without an account; in that case your data stays on your device. Creating an account is optional and enables cloud backup, multi-device sync and the AI coach.

## Data we process

Stored on your device, and on our server only if you create an account:

- Display name, sex, birth year, height, weight and weight history
- Personal goals, target weight and date, measured body-fat entries and their recorded sources, experience level, equipment and activity level
- Training plan, workout history (sets, weights, reps, effort, duration, notes)
- Food log, custom foods, water intake
- AI coach conversations
- App preferences

Account data: your email address, whether it is verified, and a salted, hashed password (scrypt). We never store your password in plain text. We send account emails only (verification and password reset).

## How data is used

- **Sync and backup:** your app data is stored on our server, linked to your account, so it can be restored on other devices.
- **AI features:** when you use the AI coach, AI plan builder or AI food estimates, the request is sent through our server to a third-party AI provider. For coaching and plans this includes a summary of your profile (goal, sex, age, height, weight, targets), training plan, this week's totals and your message. For food estimates it includes your description or the meal photo. Photos are not stored by okifit. The AI provider processes the request under its own terms; we do not use your data to train models.
- **Payments:** Stripe processes web subscriptions; Apple or Google and RevenueCat process native purchases. We receive subscription status and provider references, not card numbers. RevenueCat receives the account ID and purchase information to verify access; its service may derive approximate country from IP. We do not use advertising attribution in app code; provider integrations and final native declarations require verification.
- **Pending web checkout:** To prevent duplicate subscription creation, unresolved Checkout records retain account/plan references, exact provider request parameters (including account email or customer reference), random retry identifier, session reference and creation time. Confirmed subscription resolution, a provider-confirmed expiration (including a matching signed expiration event), or successful account deletion clears the record; unresolved outcomes require operator reconciliation. No card data is recorded. Managed backups follow the retention rule below.
- **Barcode lookup:** the barcode number (only) is sent to Open Food Facts.
- **Apple Health / Health Connect (optional):** if you turn it on, okifit reads your weight and daily step count from the last 30 days, and sleep, resting heart rate and heart-rate variability from the last 21 days, on your device. Imported weights are stored like weights you enter yourself; raw steps, sleep and heart data are excluded from application cloud sync and are used locally for daily readiness; these may be included in an explicit local export. OS or third-party SDK behavior requires separate verification. okifit never writes to your health app and never uses health data for advertising.
- **Customer service and account operations:** when the operator enables the OkiMonkey CRM connection, the server sends a pseudonymous customer reference, event type and timestamp, and for order/refund events the provider payment reference, amount and currency. No raw fitness records, password or email are included in this event payload. Account deletion removes queued nonfinancial activity for that account and queues a withdrawal event when configured; financial order and incremental refund events can remain. An already in-flight message may still arrive; the receiving system’s retention and deletion handling require separate confirmation. Pending outgoing events may remain in the local retry queue (up to 1,000 entries; entries older than three days are pruned when flushing).
- **Diagnostics:** disabled by default. Enable or withdraw in Profile on each device. Optional reports contain event counts and error categories with app version, without free text or stack traces. Essential server operational counters remain separate.
- **Backups:** the server creates daily database snapshots. While backup maintenance is running, managed snapshots are limited to the most recent 14 UTC dates (a smaller configured count may apply). Deleted accounts can remain in those snapshots until expiration. Other exported or infrastructure-level copies are not covered by this automatic rule.

We do not sell or rent personal data, show ads, or share data with advertisers.

## Device permissions

- Camera: only when you choose to photograph a meal or scan a barcode
- Notifications: only if you turn on workout reminders (native apps)
- Network state and haptics: for connectivity status and feedback

- Health data (weight, steps, sleep, resting heart rate, heart-rate variability): only if you connect Apple Health or Health Connect, read-only
- Daily check-ins (sleep, energy, soreness on a 3-point scale) and saved meals: synced with your account like your other logs
- Barcode labels you add: the product name, brand and nutrition values are shared with every okifit user who scans that barcode. Your name and email are never shown with them
- Voice logging: dictation uses your browser's or phone's built-in speech recognition, which may send the audio to that provider (for example Google or Apple). okifit only receives the resulting text

okifit does not request contacts or precise device location in its application code. Payment services may derive approximate country from IP; native SDK behavior and provider settings require verification. Optional voice dictation invokes the browser or operating system speech recognition service, which may request microphone access and process audio under its own policy. okifit does not directly receive or store the audio; it receives the transcript.

## Retention and deletion

- Signing out retains account-scoped device data and unsent edits; current clients bind them to an immutable account ID (not just email), so re-registering with the same email does not automatically upload a former account’s queue. Older signed-out email-only copies should be exported before switching; a still-valid earlier session can establish the account ID. Legacy clients must upgrade before re-registering or resuming old pending data. Deleting an account removes its saved local account snapshot and prevents automatic re-upload of the current local copy. The current local copy may remain until you reset or switch; browser/app storage, other devices and exported files must be cleared separately.
- **Profile → Delete account** removes the live account, sessions and linked fitness data. Backup copies expire under the managed backup rule above. Payment records such as provider invoice/charge/customer references, amounts, currency and dates may remain with the account link removed for reconciliation, disputes or applicable obligations. Provider references are not anonymous. The app currently has no automatic payment-ledger expiry; the final retention period and provider-side deletion rules require operator confirmation.
- Export your locally stored app data as JSON from Profile; it is not a complete copy of third-party processor records.

## Security

Data is sent over HTTPS. Sessions use random tokens stored only as hashes. Access to AI features is rate-limited per account.

## Health disclaimer

okifit is a general fitness tool and is not a medical device. Calorie targets, BMI, AI estimates and coaching are informational and are not medical advice, diagnosis or treatment.

## Children

okifit is not intended for children under 13.

## Contact

The operator's legal name, mailing address and support email are shown at the end of the hosted policy (`/privacypolicy.html`). They are set with the `LEGAL_NAME`, `LEGAL_ADDRESS` and `SUPPORT_EMAIL` server settings.

## Goal achievement sharing

BMI is calculated from height and weight, not used as a body-fat measurement. Goal cards are rendered on your device. Optional card photos are not uploaded to OkiFit or included in cloud backups; exporting the card creates a flattened PNG. Numerical values, trends and elapsed time are hidden by default and shared only when you choose them. The QR code contains the app URL and, when signed in and available, an invitation code; it never contains health measurements. Sharing opens your device's share sheet or downloads the image. You choose the recipient/platform and whether to publish. Anonymous share/download counters measure actions, not confirmed social posts.
