# OkiFit 4.7.0 — console-ready text and data-safety decision sheet
Status: prepared for operator entry, **submission blocked** until the identified evidence is supplied. Product ID com.okimonkey.okifit, build 40700 (confirm availability; do not overwrite an uploaded build). Production baseline d9b20acef10337f889e303ae7e749633349e7032; do not confuse with staging SHA or a newly built unsigned archive.

## Paste-ready listing
| Field | en-US | zh-Hans |
|---|---|---|
| Name (30 characters max) | OkiFit: Workout & Food Log | OkiFit 健身与饮食记录 |
| Apple subtitle (30 max) | Plan, log and review workouts | 训练计划、饮食与进展 |
| Play short description (80 max) | Plan workouts, log meals and review your fitness progress. | 规划训练、记录饮食，回顾每周健身进展。 |
| Category | Health & Fitness | 健康与健身 |
| Support | support@okimonkey.com | support@okimonkey.com |
| Privacy | https://okifit.okimonkey.com/privacypolicy.html | 同左 |
| Terms | https://okifit.okimonkey.com/terms.html | 同左 |
| Account deletion | https://okifit.okimonkey.com/delete-account | 同左 |
| Website | https://okifit.okimonkey.com/ | 同左 |

**English description**: Build a training week around your equipment and schedule. Record sets, reps, rest times, meals, water and weight trends. Review your progress, join a private challenge with friends or choose what to share on a progress card. Start locally without an account; optionally sign in for backup and sync. Optional AI estimates and coaching require internet and have usage limits. The app is for general fitness, not diagnosis or treatment. Optional subscription offers are shown only where configured; terms and renewal are shown before purchase.

**简体中文**：按照自己的时间与器械安排每周训练，记录组数、次数、休息时间、饮食、饮水和体重趋势。回顾自己的进展，与好友加入私密挑战，或自主选择进度卡中要分享的内容。无需注册即可本机记录；可选登录以备份和同步。可选 AI 估算与指导需要联网，并有使用次数限制。本应用仅供日常健身参考，不用于诊断或治疗。可选订阅仅在配置可用时展示，购买前展示条款和续订信息。

Apple keywords: workout,fitness,training,sets,reps,nutrition,meals,weight,progress
Reviewer notes (paste after confirming test account): Use guest mode without credentials for training and logs. Optional account enables sync and social challenges. Health integrations require device permission; only weight, steps, sleep, resting heart rate and HRV are read. No Health writes. Account deletion is available in Profile. The app does not provide medical diagnosis. Supply a dedicated controllable demo login securely in App Review fields if sign-in functionality must be inspected; no real account. Native subscription products/restore must be tested first, not represented as available where disabled.

### App Store Connect / Play assets and content gates
Existing Play upload icon docs/store/play-icon.png (512x512 RGBA), feature.png (1024x500), Apple AppIcon-512@2x.png (1024x1024, no alpha) validated. Six EN web samples (1170x2532) are design references, not native captures; do not upload them as native evidence. On signed device capture today, train, workout, active, nutrition, progress, six per required EN/zh-Hans locale. Play phone 2–8 images, PNG/JPEG, 320–3840 each side, max 8MB, 1080x1920 preferred. Apple iPhone 1320x2868 (or valid current alternatives); iPad 2064x2752 if app supports it. Obtain signed capture and validate actual device family before final upload. Do not resize Web screenshots to fake native. 
Play target audience: intended 13+, verify actual target ages using account and questionnaire before selection; no promise of age-rating result. No ad SDK/ad network in source, free/pro ad-free; confirm archive/network. Users interact in private opt-in challenges (answer UGC/user interaction accurately). Mark health/fitness functionality; not medical device. Content rating, export compliance, territories, legal operator, store agreements, subscription IDs/prices/availability, and review demo are owner/console fields, not guessed.

### Data safety / privacy selections
See DATA-SAFETY-1215.csv: one row per data type, current code evidence, Apple disclosure/linkage/purpose, Play collected/shared/required/ephemeral/purpose, and release blocker. "Review" is a hard stop, not a selectable answer. For collected optional data, select optional (guest mode is available). No exemption for processor shared data without verified contract/actual data flow. On-device only data is not off-device collection; disclose health app permission purposes separately. Google requires off-device ephemeral data in form even when only transient. Apple SDK report and third-party retention must match shipping app.
Security: transit encrypted on production HTTPS; check actual TLS, SDK destinations and provider handling before selecting Yes. Account deletion available in app and web link; live records removed at deletion and backup copies age out after 14 days; disclose that local device records may remain until reset. No card number collected by OkiFit, purchase status/reference collected; processors may receive their own payment info. No tracking/ads intended; confirm actual archive privacy report and network. Optional diagnostics only counts and redacted error categories; do not state historic records are purged. Voice uses browser/device recognition and can send audio to the OS/provider; do not declare blanket no microphone use or no provider audio until verified. Legal contact, actual processor retention, store SDK data collection, data sharing classification and final rating remain explicit owner review.

### Approvals and upload hold
- Legal name/mailing address, support inbox final authentication/delivery; verify published policy matches candidate.
- Confirm OpenRouter and actual downstream AI model provider terms, photo/text retention, Stripe/RevenueCat/Apple/Google/recognition processor handling; classify sharing and optionality; record contractual evidence.
- Android signed bundle and registered Play upload certificate, Play device verification; Apple signed archive/SDK privacy report and release account.
- Physical share/health checks, native screenshots, actual native store purchase/restore test; do not advertise unavailable native purchases.
- Final console review/identity, rating and submission only by owner. No store submission/payment from this packet.

Sources: https://support.google.com/googleplay/android-developer/answer/10787469 ; https://support.google.com/googleplay/android-developer/answer/13327111 ; https://support.google.com/googleplay/android-developer/answer/9866151 ; https://developer.apple.com/app-store/app-privacy-details/ ; https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications ; https://developer.apple.com/documentation/healthkit/protecting-user-privacy
