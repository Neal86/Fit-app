"""Offline release-gate self-test; does not run real acceptance or access credentials."""
import csv,json,subprocess,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def run(cmd):
    r=subprocess.run(cmd,cwd=root,text=True,check=True,capture_output=True)
    return r.stdout.strip()
results=[
 run([sys.executable,'scripts/native-device-qa.py','--self-test']),
 run([sys.executable,'scripts/mail-header-acceptance.py','--self-test']),
 run(['node','scripts/stripe-sandbox-preflight.mjs','--self-test'])
]
with (root/'docs/store/DATA-SAFETY-1215.csv').open(encoding='utf-8',newline='') as fp:
    rows=list(csv.DictReader(fp))
assert len(rows)==16 and len({r['data_type'] for r in rows})==16 and all(None not in r and all(r.values()) for r in rows)
assert any('Review' in r.values() for r in rows)
print(json.dumps({'self_tests':results,'data_safety_rows':len(rows),'actual_native':0,'actual_mail':0,'actual_stripe':0,'submission_allowed':False},indent=2))
