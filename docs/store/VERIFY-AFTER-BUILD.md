# Verify a release after building

These checks do not build an AAB, run Gradle, sign anything, or call the network. Run them from the repository root.

## 1. Build the shared web bundle for the release origin

```bash
VITE_API_BASE=https://okifit.okimonkey.com npm run build
```

PowerShell:

```powershell
$env:VITE_API_BASE = 'https://okifit.okimonkey.com'
npm run build
```

`VITE_API_BASE` must be an `https://` origin only: no `http://`, localhost, IP address, `.local`, placeholder host, path, trailing slash, query or fragment.

## 2. Verify the release target and compiled JS

```bash
VITE_API_BASE=https://okifit.okimonkey.com npm run verify:target
```

Optional host allow-list (comma-separated, case-insensitive):

```bash
VITE_API_BASE=https://okifit.okimonkey.com ALLOWED_API_HOSTS=okifit.okimonkey.com npm run verify:target
```

The command fails non-zero with a clear message when the origin is invalid, is not in `ALLOWED_API_HOSTS`, or is missing from the compiled `.js` files under `dist/`.

## 3. Verify legal/operator details

The legal entity name, mailing address and support email are rendered from environment variables. Do not hardcode them in `public/terms.html` or `public/privacypolicy.html`.

```bash
LEGAL_NAME="Your registered legal entity" \
LEGAL_ADDRESS="Your full mailing address" \
SUPPORT_EMAIL="support@your-domain.example" \
npm run verify:legal
```

PowerShell:

```powershell
$env:LEGAL_NAME = 'Your registered legal entity'
$env:LEGAL_ADDRESS = 'Your full mailing address'
$env:SUPPORT_EMAIL = 'support@your-domain.example'
npm run verify:legal
```

`verify:legal` fails while any of `LEGAL_NAME`, `LEGAL_ADDRESS` or `SUPPORT_EMAIL` is missing, still a placeholder, or while placeholder text is found in `PRIVACY.md`, `public/`, `src/` or `docs/store/`.

## 4. Verify an AAB (after Android tooling produced it)

```bash
python scripts/verify-aab.py \
  android/app/build/outputs/bundle/release/app-release.aab \
  --api-base https://okifit.okimonkey.com \
  --sha256 <expected-64-character-hex-sha256>
```

Add `--require-signed` when the file must be signed:

```bash
python scripts/verify-aab.py \
  android/app/build/outputs/bundle/release/app-release-signed.aab \
  --api-base https://okifit.okimonkey.com \
  --sha256 <expected-64-character-hex-sha256> \
  --require-signed
```

The script prints the file SHA-256, checks ZIP CRC, requires `base/manifest/AndroidManifest.xml` and `BundleConfig.pb`, searches `base/assets/public/` JS files for the API base string, and reports `SIGNED` or `UNSIGNED`. Unsigned AABs pass unless `--require-signed` is given. It never accepts or prints keystore passwords. If `bundletool` or `jarsigner` is on `PATH`, it also runs `bundletool validate --bundle=<file>` and `jarsigner -verify <file>` and reports the result; otherwise it prints `skipped (not on PATH)`.

## 5. Full local check

```bash
npm run check .
```
