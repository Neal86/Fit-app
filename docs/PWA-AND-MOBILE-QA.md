# OkiFit PWA and reusable mobile QA

## PWA implementation

- Entry /install before onboarding and from Profile; bilingual install guidance, real browser install prompt where available, installed state detection. Native apps hide the install entry.
- Manifest uses standalone display, stable ID and a separate safe-zone maskable icon.
- npm run build generates a content-hashed worker and precaches all build JS/CSS chunks and core assets. API requests, account responses and token-bearing navigation URLs are never written to Cache Storage.
- Offline local training/food/weight/water logging works after the initial precache. Network-only features remain network-only. Local browser storage is not a substitute for cloud backup.
- Update waits for explicit user action; disabled during an active workout. One prior asset cache retained for tabs with older chunks.
- Apple Health / Health Connect are native-only. Imported weight history can sync through the existing account system. Steps, sleep and heart metrics remain device-local; do not claim automatic PWA access or add sensitive cloud sync without a separate consent design.

## Reproduction

On N20630, run npm run check. Serve dist using the Node server on port 4180 with a separate local DATA_DIR. Run python e2e/pwa.py with Chrome and Python Playwright. The optional PWA_TEST_BASE and PWA_TEST_OUT variables set the local test endpoint and evidence directory. For the update test, copy dist to pwa-update-fixture (never point this test at live assets), start another local Node server on port 4182 with STATIC_DIR pointing at pwa-update-fixture and a separate DATA_DIR, then python e2e/pwa_update.py. The test temporarily edits only the copied worker and restores it. No live accounts or production APIs used.

Observed: 15 PWA checks passed, including Chromium installability diagnostics, offline first visits to five routes, local water log persistence, no cached API/token URLs, Chinese iPhone guidance (Chromium with iPhone UA, not Safari). Two update checks passed: hold during active workout and preserve completed log after update. 52 frontend and 23 backend tests, lint and build passed. Actual OS home-screen installation, Safari/iPhone and native health permission acquisition still require device tests.

## Reusable AI QA host

N20630 / C:\Users\Administrator\OakiStudioQA. Dedicated OakiStudioQA Android 14 Pixel 6 AVD (emulator-5580), ADB, Python, Chrome/Playwright. qa.py supports explicit-device launch, install, screenshot, UI hierarchy, exact-label click, tap, swipe, input, logcat and append-only test records, plus multi-viewport browser capture. start-android.ps1 starts only the dedicated AVD. System Settings navigation and screenshots/DOM hierarchy/logcat verified. See host README for commands. iOS requires an authorized Mac/Xcode/XCUITest or equivalent remote device setup; no Mac node verified. Android physical-device checks remain separate.

No production deployment or main merge performed.
