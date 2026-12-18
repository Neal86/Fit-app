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
- **Payments:** if you subscribe to Pro, Stripe processes your payment. We receive your subscription status and a customer reference, never your card number.
- **Barcode lookup:** the barcode number (only) is sent to Open Food Facts.
- **Apple Health / Health Connect (optional):** if you turn it on, okifit reads your weight and daily step count from the last 30 days, and sleep, resting heart rate and heart-rate variability from the last 21 days, on your device. Imported weights are stored like weights you enter yourself; steps, sleep and heart data stay on the device and are only used to work out your daily readiness. okifit never writes to your health app and never uses health data for advertising.
- **Diagnostics:** disabled by default. Enable or withdraw in Profile on each device. Optional reports contain event counts and error categories with app version, without free text or stack traces. Essential server operational counters remain separate.
- **Backups:** the server keeps daily database snapshots and retains the newest 14 by default (`BACKUP_KEEP`). Operators can optionally set `BACKUP_MAX_AGE_DAYS` to delete snapshots older than that many days, always keeping at least the newest snapshot. Deleted accounts disappear from snapshots as they age out.

We do not sell or rent personal data, show ads, or share data with advertisers.

## Device permissions

- Camera: only when you choose to photograph a meal or scan a barcode
- Notifications: only if you turn on workout reminders (native apps)
- Network state and haptics: for connectivity status and feedback

- Health data (weight, steps, sleep, resting heart rate, heart-rate variability): only if you connect Apple Health or Health Connect, read-only
- Daily check-ins (sleep, energy, soreness on a 3-point scale) and saved meals: synced with your account like your other logs
- Barcode labels you add: the product name, brand and nutrition values are shared with every okifit user who scans that barcode. Your name and email are never shown with them
- Voice logging: dictation uses your browser's or phone's built-in speech recognition, which may send the audio to that provider (for example Google or Apple). okifit only receives the resulting text

okifit does not access contacts or location. Optional voice dictation invokes the browser or operating system speech recognition service, which may request microphone access and process audio under its own policy. okifit does not directly receive or store the audio; it receives the transcript.

## Retention and deletion

- Device data stays until you reset the app, clear storage or uninstall.
- Account data stays until you delete your account. **Profile → Delete account** permanently deletes your account, sessions and all live cloud data immediately (including synced records, family invitations keyed by your email and free-text audit details linked to you).
- Payment ledger rows (receipts and refunds) are retained after account deletion for reconciliation, with your account link cleared (`user_id` is set to null). They contain provider identifiers (invoice id or charge id), a Stripe customer reference (`customer_id`), amount, currency, transaction timestamp and an account deletion timestamp. They do not contain your email address, name or free text.
- If the operator enables `RETENTION_LEDGER_ANONYMIZE_DAYS`, payment ledger rows of deleted accounts are anonymized after that many days from account deletion: the remaining personal identifiers (`customer_id`; `user_id` is already null) are cleared while invoice/charge id, amount, currency and timestamps are kept for reconciliation. This cleanup is off by default.
- Backup snapshots are written daily. By default the newest 14 are kept and older snapshots are removed; deleted accounts disappear from snapshots as those snapshots age out. If the operator enables `BACKUP_MAX_AGE_DAYS`, snapshots older than that many days are also removed, but at least the newest snapshot is always kept. This cleanup is off by default.
- You can export all your data as JSON at any time from Profile.
- Technical details of these settings are in `docs/RETENTION.md`. Retention depends on the operator's configuration and is not a claim of legal compliance.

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
