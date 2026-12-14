"""Inspect an AAB. Use jarsigner separately to validate the upload certificate."""
import hashlib
import json
from pathlib import Path
import sys
import zipfile

path = Path(sys.argv[1])
expected = sys.argv[2]
root = 'base/assets/public/'
with zipfile.ZipFile(path) as archive:
    proof = json.loads(archive.read(root+'native-release.json'))
    js = archive.read(root+proof['entry'].lstrip('/'))
    if not (proof['api']=='https://okifit.okimonkey.com' and proof['api'].encode() in js
            and proof['entry'].encode() in archive.read(root+'index.html')
            and hashlib.sha256(js).hexdigest()==proof['sha256']
            and len(expected)==40 and proof['commit']==expected):
        raise SystemExit('Wrong API, commit or entry digest')
    proof['signatureFiles'] = [n for n in archive.namelist()
                               if n.startswith('META-INF/') and n.endswith(('.RSA','.EC','.DSA'))]
    proof['aabSHA256'] = hashlib.sha256(path.read_bytes()).hexdigest()
    proof['bytes'] = path.stat().st_size
    print(json.dumps(proof,indent=2))
