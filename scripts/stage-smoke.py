"""Loopback-only staged web checks. Never call production or real providers."""
import argparse, hashlib, json, re, urllib.request, urllib.error
from urllib.parse import urlsplit
from datetime import datetime, timezone
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--origin',required=True)
a=p.parse_args()
u=urlsplit(a.origin)
if u.scheme!='http' or u.hostname!='127.0.0.1' or not u.port or u.username or u.password or u.path or u.query or u.fragment:
    p.error('only explicit http://127.0.0.1:PORT local isolated staging allowed')
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a,**kw): return None
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
paths=['/','/healthz','/api/billing/config','/api/native-billing/config','/api/ai/status','/privacypolicy.html','/terms.html','/delete-account','/manifest.webmanifest','/sw.js','/icon-512.png','/api/me']
rows=[]
for path in paths:
    expected=401 if path=='/api/me' else 200
    try:
        try:r=opener.open(a.origin+path,timeout=15)
        except urllib.error.HTTPError as e:r=e
        with r:code=r.status;body=r.read()
        assert code==expected and body
        row={'path':path,'status':code,'pass':True}
        if path=='/healthz':assert body.strip()==b'ok'
        if path in ('/','/delete-account'):
            entry=re.search(rb'/assets/index-[\w-]+\.js',body).group().decode()
            with opener.open(a.origin+entry,timeout=15) as js:row['entry_sha256']=hashlib.sha256(js.read()).hexdigest()
            row['entry']=entry
        if path in ('/api/billing/config','/api/native-billing/config','/api/ai/status'):
            cfg=json.loads(body);assert cfg['enabled'] is False;row['provider_disabled']=True
        if path=='/manifest.webmanifest':assert json.loads(body)['display']=='standalone'
        rows.append(row)
    except Exception as e:rows.append({'path':path,'pass':False,'error':type(e).__name__})
print(json.dumps({'origin':a.origin,'at':datetime.now(timezone.utc).isoformat(),'tests':rows,'passed':sum(x['pass'] for x in rows),'total':len(rows),'scope':'isolated local GET; no account, device, mail, payment or commercial gate'},indent=2))
raise SystemExit(0 if all(x['pass'] for x in rows) else 1)
