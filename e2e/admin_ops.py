"""Real HTTP + browser validation of admin ownership, user actions and overview rendering."""
import os,json,pathlib,subprocess,tempfile,time,urllib.request,sqlite3,hashlib
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[1];BASE='http://127.0.0.1:3303'
def req(path,payload=None,token=None):
 headers={'Content-Type':'application/json'}
 if token:headers['Authorization']='Bearer '+token
 with urllib.request.urlopen(urllib.request.Request(BASE+path,data=None if payload is None else json.dumps(payload).encode(),headers=headers),timeout=20) as r:return json.load(r)
with tempfile.TemporaryDirectory() as data:
 env={**os.environ,'PORT':'3303','DATA_DIR':data,'APP_URL':BASE,'ADMIN_EMAILS':'admin@ops.test','SMTP_URL':''}
 with open(data+'/server.log','w') as log:
  server=subprocess.Popen(['node','server/index.mjs'],cwd=ROOT,env=env,stdout=log,stderr=log)
  try:
   for _ in range(100):
    try:urllib.request.urlopen(BASE+'/healthz',timeout=1);break
    except Exception:time.sleep(.1)
   initial=req('/api/auth/register',{'email':'admin@ops.test','password':'password123'});assert not initial['admin']
   req('/api/auth/register',{'email':'member@ops.test','password':'password123','campaign':{'source':'instagram','campaign':'launch'}})
   with sqlite3.connect(data+'/fitflow.db') as db:
    user=db.execute('SELECT id FROM users WHERE email=?',('admin@ops.test',)).fetchone()[0]
    db.execute('INSERT INTO tokens VALUES(?,?,?,?)',(hashlib.sha256(b'admin-test-reset').hexdigest(),user,'reset',int(time.time()*1000)+60000))
   owner=req('/api/auth/reset',{'token':'admin-test-reset','password':'password123'});assert owner['admin']
   assert req('/api/admin/users?q=member',token=owner['token'])['total']==1
   with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('E2E_CHROMIUM'),args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':390,'height':844});p.set_default_timeout(20000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(BASE);p.locator('input[autocomplete=given-name]').fill('Admin');p.locator('button[type=submit]').click();p.get_by_text('Lose fat while keeping muscle',exact=True).click();p.locator('button[type=submit]').click();p.locator('button[type=submit]').click();p.get_by_text('Start training',exact=True).click()
    p.evaluate('(auth)=>localStorage.setItem("fitflow-auth",JSON.stringify(auth))',owner)
    p.goto(BASE+'/admin');expect(p.get_by_role('heading',name='Studio · All apps')).to_be_visible()
    expect(p.get_by_role('cell',name='member@ops.test',exact=True)).to_be_visible()
    expect(p.get_by_text('instagram / / launch',exact=False)).to_be_visible()
    p.on('dialog',lambda d:d.accept())
    p.get_by_role('row').filter(has=p.get_by_role('cell',name='member@ops.test',exact=True)).get_by_role('button',name='Suspend',exact=True).click()
    expect(p.get_by_role('row').filter(has=p.get_by_role('cell',name='member@ops.test',exact=True)).get_by_role('button',name='Restore',exact=True)).to_be_visible()
    assert req('/api/admin/users?q=member',token=owner['token'])['items'][0]['suspended']==1
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    p.screenshot(path='/tmp/okifit-admin-mobile.png',full_page=True)
    p.evaluate("()=>{const k='fitflow-state-v3',s=JSON.parse(localStorage.getItem(k));s.preferences.language='zh';localStorage.setItem(k,JSON.stringify(s))}");p.reload()
    expect(p.get_by_role('heading',name='工作室 · 多 App 总览')).to_be_visible();assert not errors,errors
    browser.close();print('PASS: verified administrator, real APIs, user suspension, campaign, EN/ZH mobile dashboard')
  finally:server.terminate();server.wait(timeout=10)
