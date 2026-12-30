"""Human-in-the-loop native acceptance, never an emulator or a substitute for OS permission UI."""
import argparse, json, subprocess, sys, re, datetime
from pathlib import Path
PACKAGE='com.okimonkey.okifit'
VERSION='4.7.0'
BUILD='40700'
CASES=[
 ('S01','In private synthetic-account challenge, open invite text via native share sheet; copy locally, verify title/text and correct HTTPS URL.'),
 ('S02','Open share sheet again, cancel; app returns unchanged, no external message.'),
 ('S03','Goal card: share PNG to local Files only; open image, verify 1080x1350, legible content and QR URL; no external recipient.'),
 ('S04','Cancel PNG share; reopen and share another synthetic card, verify no stale file.'),
 ('S05','Disable values/chart/photo privacy options; preview and saved card must omit these data; switch EN/ZH and repeat.'),
 ('H01','On test-only device/account open Profile > Health data. Health Connect / HealthKit prompt lists only read weight, steps, sleep, resting HR, HRV; no writes.'),
 ('H02','Deny all; screen remains usable, no import and no misleading synced state. If OS hides read denial, verify empty imports instead.'),
 ('H03','Grant weight only; import known synthetic sample, confirm unit/date and one newest weight per day; other categories not imported.'),
 ('H04','Grant remaining requested read types where supported; use only known synthetic samples, verify per-day steps/sleep/resting HR/HRV and empty categories; no write.'),
 ('H05','Reopen app and enable sync; same synthetic sample is not duplicated; test offline and reconnection.'),
 ('H06','Revoke permissions in OS settings, relaunch; no new samples imported, no crash, status accurately reflects unavailable access.'),
 ('H07','Disable local sync; reopen, no further import; web account sees only actually synced test weight, second account cannot see it.'),
 ('H08','Reset synthetic test data/account only, verify existing OS Health source unchanged; do not delete a real account.')
]
def run(*cmd):
    return subprocess.check_output(cmd,text=True,stderr=subprocess.STDOUT,timeout=30).strip()
def android_devices(s):
    return [line.split()[0] for line in s.splitlines() if len(line.split())>=2 and line.split()[1]=='device' and not line.split()[0].startswith('emulator-')]
def physical_android(serial, adb):
    if serial not in android_devices(run(adb,'devices','-l')):raise ValueError('selected online physical-device candidate required')
    for prop in ['ro.kernel.qemu','ro.boot.qemu']:
        if run(adb,'-s',serial,'shell','getprop',prop)=='1':raise ValueError('emulator rejected')
    pkg=run(adb,'-s',serial,'shell','dumpsys','package',PACKAGE)
    if not re.search(r'\bversionName='+re.escape(VERSION)+r'\b',pkg) or not re.search(r'\bversionCode='+BUILD+r'\b',pkg):raise ValueError('expected installed package version/build not confirmed')
    return 'Android physical candidate; installed version/build verified'
def ios_devices(s):
    result=[]; active=False
    for line in s.splitlines():
        if line.startswith('== Devices =='):active=True
        elif line.startswith('=='):active=False
        elif active and '(Simulator)' not in line:
            match=re.search(r'\(([0-9A-Fa-f-]{20,})\)\s*$',line)
            if match:result.append(match.group(1).lower())
    return result
def physical_ios(serial):
    if sys.platform!='darwin':raise ValueError('macOS with paired iPhone and Xcode required')
    if serial.lower() not in ios_devices(run('xcrun','xctrace','list','devices')):raise ValueError('selected physical device UDID not listed')
    apps=run('xcrun','devicectl','device','info','apps','--device',serial)
    if PACKAGE not in apps:raise ValueError('expected app not listed on paired device')
    return 'iOS physical candidate; verify app version/build in installed app and Xcode before every case'
def valid_digest(value):
    return bool(re.fullmatch(r'[0-9a-f]{64}', value or ''))
def valid_release(value):
    return bool(re.fullmatch(r'[0-9a-f]{40}', value or ''))

def self_test():
    assert android_devices('List of devices attached\nA device usb:1\nemulator-5554 device\nB unauthorized\nC offline')==['A']
    assert ios_devices('== Devices ==\nPhone (18.1) (00008110-0011223344556677)\n== Simulators ==\nPhone (18.1) (FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF)')==['00008110-0011223344556677']
    assert len({x[0] for x in CASES})==len(CASES)==13
    assert valid_release('a'*40) and not valid_release('a'*7) and not valid_release('g'*40)
    assert valid_digest('b'*64) and not valid_digest('b'*40) and not valid_digest(None)
    print('native QA parser/checklist self-test 5/5; not a device test')
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--platform',choices=['android','ios']);p.add_argument('--device');p.add_argument('--adb',default='adb');p.add_argument('--run',action='store_true');p.add_argument('--self-test',action='store_true');p.add_argument('--out',default='native-qa-results.json')
    p.add_argument('--release-sha');p.add_argument('--artifact-sha',help='SHA256 of the signed package/archive verified by operator')
    a=p.parse_args()
    if a.self_test:self_test();return 0
    if a.run and (not valid_release(a.release_sha) or not valid_digest(a.artifact_sha)):p.error('--run requires full 40-character release SHA and 64-character signed archive SHA256')
    if not a.platform or not a.device:p.error('explicit platform and device serial/UDID required (no auto-selection)')
    try: gate=physical_android(a.device,a.adb) if a.platform=='android' else physical_ios(a.device)
    except (ValueError,OSError,subprocess.SubprocessError) as e:
        print('BLOCKED: physical device/app preflight did not pass:', type(e).__name__ if not isinstance(e,ValueError) else str(e));return 2
    print(gate)
    if not a.run:return 0
    if Path(a.out).exists():
        print('BLOCKED: use a new evidence filename to avoid overwriting prior results');return 2
    if input(f'Confirm private synthetic fixture, installed signed {VERSION}/{BUILD}, source {a.release_sha}, signed digest {a.artifact_sha}, and OS/device physically observed [YES]: ')!='YES':return 2
    results=[]
    for id,case in CASES:
        print(id,case)
        while True:
            status=input('Observed result [pass/fail/blocked]: ').strip().lower()
            if status in ('pass','fail','blocked'):break
        evidence=input('Local redacted evidence reference (no personal health data/secret): ').strip()
        if status=='pass' and not evidence:status='blocked'
        results.append({'id':id,'status':status,'evidence':evidence})
        Path(a.out).write_text(json.dumps({'timestamp':datetime.datetime.now(datetime.timezone.utc).isoformat(),'platform':a.platform,'version':VERSION,'build':BUILD,'release':a.release_sha,'signed_artifact_sha256':a.artifact_sha,'artifact_binding':'operator confirmed; runner does not prove installed binary signature','physical_preflight':gate,'human_observed':True,'results':results},indent=2),encoding='utf-8')
    return 0 if all(x['status']=='pass' for x in results) else 1
if __name__=='__main__':raise SystemExit(main())
