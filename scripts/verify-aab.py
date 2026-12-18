"""Verify an Android App Bundle (.aab) without building, signing or printing secrets.

Usage:
  verify-aab.py <file.aab> --api-base <https url> [--sha256 <hex>] [--require-signed]

Legacy compatibility for store-preflight.py:
  verify-aab.py <file.aab> <expected-commit-sha>
"""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path
from urllib.parse import urlsplit


def fail(message):
    print(f'FAIL: {message}', file=sys.stderr)
    raise SystemExit(1)


def sha256_file(path):
    digest = hashlib.sha256()
    with Path(path).open('rb') as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def validate_api_base(raw):
    value = str(raw or '').strip()
    if not value:
        fail('--api-base is required')
    parts = urlsplit(value)
    if parts.scheme != 'https' or not parts.hostname:
        fail('--api-base must be an https URL with a hostname')
    if parts.username or parts.password:
        fail('--api-base must not contain credentials')
    if parts.query or parts.fragment:
        fail('--api-base must not contain a query string or fragment')
    if parts.path not in ('', '/'):
        fail('--api-base must be an origin only, without a path')
    if parts.path == '/':
        value = value[:-1]
    return value


def run_tool(name, args):
    executable = shutil.which(name)
    if not executable:
        print(f'{name}: skipped (not on PATH)')
        return None
    try:
        completed = subprocess.run([executable, *args], capture_output=True, text=True, timeout=180, check=False)
    except Exception as error:  # pragma: no cover - depends on local tooling
        print(f'{name}: error running: {error}')
        return False
    output = (completed.stdout + completed.stderr).strip()
    print(f'{name}: exit {completed.returncode}')
    if output:
        print(output[:4000])
    return completed.returncode == 0


def legacy_mode(path, expected_commit):
    root = 'base/assets/public/'
    with zipfile.ZipFile(path) as archive:
        proof = json.loads(archive.read(root + 'native-release.json'))
        js = archive.read(root + proof['entry'].lstrip('/'))
        if not (proof['api'] == 'https://okifit.okimonkey.com'
                and proof['api'].encode() in js
                and proof['entry'].encode() in archive.read(root + 'index.html')
                and hashlib.sha256(js).hexdigest() == proof['sha256']
                and len(expected_commit) == 40
                and proof['commit'] == expected_commit):
            raise SystemExit('Wrong API, commit or entry digest')
        proof['signatureFiles'] = [name for name in archive.namelist()
                                   if name.startswith('META-INF/') and name.endswith(('.RSA', '.EC', '.DSA'))]
        proof['aabSHA256'] = hashlib.sha256(Path(path).read_bytes()).hexdigest()
        proof['bytes'] = Path(path).stat().st_size
        print(json.dumps(proof, indent=2))


def main():
    argv = sys.argv[1:]
    for token in argv:
        if re.match(r'^-{1,2}(storepass|keypass)(=|$)', token, re.I):
            fail('Keystore passwords are not accepted as arguments; sign separately with jarsigner or Android Studio.')
    if len(argv) == 2 and not argv[0].startswith('-') and not argv[1].startswith('-'):
        legacy_mode(argv[0], argv[1])
        return

    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('aab', help='path to the .aab file')
    parser.add_argument('--api-base', required=True, help='https origin that must appear in base/assets/public JS')
    parser.add_argument('--sha256', help='expected SHA-256 of the .aab file')
    parser.add_argument('--require-signed', action='store_true', help='fail when META-INF has no signature files')
    args = parser.parse_args(argv)

    path = Path(args.aab)
    if not path.is_file():
        fail(f'AAB file not found: {path}')

    api_base = validate_api_base(args.api_base)
    actual_sha = sha256_file(path)
    print(f'SHA-256: {actual_sha}')
    if args.sha256:
        expected_sha = args.sha256.strip().lower()
        if not re.fullmatch(r'[0-9a-f]{64}', expected_sha):
            fail('--sha256 must be 64 hexadecimal characters')
        if expected_sha != actual_sha:
            fail(f'SHA-256 mismatch: expected {expected_sha}, got {actual_sha}')
        print('SHA-256 match: OK')

    try:
        with zipfile.ZipFile(path) as archive:
            bad_entry = archive.testzip()
            if bad_entry is not None:
                fail(f'ZIP CRC check failed for entry: {bad_entry}')
            print('ZIP CRC: OK')

            names = set(archive.namelist())
            for required in ('base/manifest/AndroidManifest.xml', 'BundleConfig.pb'):
                if required not in names:
                    fail(f'Missing required entry: {required}')
                print(f'Entry present: {required}')

            js_files = sorted(name for name in names
                              if name.startswith('base/assets/public/') and name.lower().endswith('.js'))
            needle = api_base.encode('utf-8')
            matches = [name for name in js_files if needle in archive.read(name)]
            if not matches:
                fail(f'API base {api_base} not found in base/assets/public JS files ({len(js_files)} checked)')
            print(f'API base found in {len(matches)} JS file(s): {", ".join(matches)}')

            signature_files = sorted(name for name in names
                                     if name.startswith('META-INF/') and re.search(r'\.(RSA|DSA|EC)$', name, re.I))
            signed = bool(signature_files)
            if signed:
                print(f'Signature: SIGNED ({", ".join(signature_files)})')
            else:
                print('Signature: UNSIGNED (no META-INF signature block files)')
                if args.require_signed:
                    fail('AAB is unsigned and --require-signed was given')
    except zipfile.BadZipFile as error:
        fail(f'Not a valid ZIP/AAB file: {error}')

    bundletool_ok = run_tool('bundletool', ['validate', f'--bundle={path}'])
    if bundletool_ok is False:
        fail('bundletool validate failed')
    jarsigner_ok = run_tool('jarsigner', ['-verify', str(path)])
    if jarsigner_ok is False and (signed or args.require_signed):
        fail('jarsigner -verify failed')

    print('RESULT: PASS')


if __name__ == '__main__':
    main()
