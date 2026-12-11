"""Real-browser goal creation, PNG export, privacy controls, sync and referral signup."""
import os, json, pathlib, subprocess, tempfile, time, urllib.request, base64
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE='http://127.0.0.1:3302'
OUT=pathlib.Path(os.environ.get('E2E_OUT','/tmp/okifit-goals-e2e'));OUT.mkdir(parents=True,exist_ok=True)
def req(path,payload=None,token=None):
 headers={'Content-Type':'application/json'}
 if token:headers['Authorization']='Bearer '+token
 with urllib.request.urlopen(urllib.request.Request(BASE+path,data=None if payload is None else json.dumps(payload).encode(),headers=headers),timeout=10) as r:return json.load(r)
with tempfile.TemporaryDirectory() as data:
 env={**os.environ,'PORT':'3302','DATA_DIR':data,'APP_URL':BASE}
 for k in list(env):
  if k.startswith(('STRIPE_','AI_','SMTP_','REVENUECAT_')):env.pop(k)
 with open(data+'/server.log','w') as log:
  server=subprocess.Popen(['node','server/index.mjs'],cwd=ROOT,env=env,stdout=log,stderr=log)
  try:
   for _ in range(100):
    try:urllib.request.urlopen(BASE+'/healthz',timeout=1);break
    except Exception:time.sleep(.1)
   owner=req('/api/auth/register',{'email':'owner@goals.test','password':'password123'})
   with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('E2E_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    context=browser.new_context(viewport={'width':360,'height':800},locale='en-US',accept_downloads=True)
    p=context.new_page();p.set_default_timeout(15000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(BASE);p.locator('input[autocomplete=given-name]').fill('Tester');p.locator('label:has-text("Weight") input').fill('85')
    p.locator('button[type=submit]').click();p.get_by_text('Lose fat while keeping muscle',exact=True).click();p.locator('button[type=submit]').click();p.locator('button[type=submit]').click();p.get_by_text('Start training',exact=True).click()
    expect(p.locator('section.today')).to_be_visible()
    p.evaluate("""()=>{const k='fitflow-state-v3',s=JSON.parse(localStorage.getItem(k));s.profile.heightCm=175;s.profile.weightKg=85;s.profile.targetWeightKg=75;s.weightHistory=[{id:'baseline',date:'2026-01-01',weightKg:85}];localStorage.setItem(k,JSON.stringify(s))}""")
    p.goto(BASE+'/progress');expect(p.get_by_text('27.8',exact=True)).to_be_visible()
    p.get_by_label('Goal type',exact=True).select_option('bmi');p.get_by_label('Target value',exact=True).fill('24.5');p.get_by_role('button',name='Set goal',exact=True).click()
    p.get_by_label('Today weight',exact=True).fill('75');p.get_by_role('button',name='Save measurements',exact=True).click()
    expect(p.get_by_text('24.5',exact=True).first).to_be_visible()
    p.get_by_label('Today body fat',exact=True).fill('25');p.get_by_role('button',name='Save measurements',exact=True).click()
    p.get_by_label('Goal type',exact=True).select_option('bodyFat');p.get_by_label('Target value',exact=True).fill('20');p.get_by_role('button',name='Set goal',exact=True).click()
    p.get_by_label('Today body fat',exact=True).fill('20');p.get_by_label('Body fat source',exact=True).select_option('device');p.get_by_role('button',name='Save measurements',exact=True).click()
    p.reload();expect(p.locator('.goal-item')).to_have_count(3)
    p.evaluate('(auth)=>localStorage.setItem("fitflow-auth",JSON.stringify(auth))',owner);p.reload()
    p.locator('.goal-item').filter(has=p.get_by_role('heading',name='BMI · 24.5',exact=True)).get_by_role('button',name='Create achievement card').click()
    expect(p.locator('.goal-card-image')).to_be_visible();expect(p.get_by_label('Show values',exact=True)).not_to_be_checked()
    with p.expect_download() as download:p.get_by_role('button',name='Download image',exact=True).click()
    download.value.save_as(OUT/'private-card.png')
    p.get_by_label('Show values',exact=True).check();p.get_by_label('Show trend',exact=True).check();p.get_by_label('Show elapsed time',exact=True).check()
    expect(p.locator('.goal-card-image')).to_be_visible()
    with p.expect_download() as download:p.get_by_role('button',name='Download image',exact=True).click()
    download.value.save_as(OUT/'bmi-card.png')
    assert (OUT/'bmi-card.png').read_bytes().startswith(b'\x89PNG')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    # Capture actual Web Share payload without publishing anywhere.
    p.evaluate("()=>{navigator.canShare=()=>true;navigator.share=async d=>{window.sharedPayload={title:d.title,text:d.text,url:d.url,files:d.files.map(f=>({name:f.name,size:f.size,type:f.type}))}}}")
    p.get_by_role('button',name='Share image',exact=True).click();p.wait_for_function('window.sharedPayload')
    if os.environ.get('QR_DECODER_PATH'):
     p.evaluate(pathlib.Path(os.environ['QR_DECODER_PATH']).read_text())
     decoded=p.evaluate("""()=>{const img=document.querySelector('.goal-card-image'),c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const pixels=ctx.getImageData(0,0,c.width,c.height);return jsQR(pixels.data,c.width,c.height)?.data}""")
     assert decoded==p.evaluate('window.sharedPayload.url'), 'QR destination mismatch'
    payload=p.evaluate('window.sharedPayload');assert payload['files'][0]['type']=='image/png';assert '?ref=' in payload['url'];assert 'BMI' in payload['text']
    p.get_by_label('Show values',exact=True).uncheck();expect(p.locator('.goal-card-image')).to_be_visible()
    p.get_by_role('button',name='Share image',exact=True).click();p.wait_for_function('window.sharedPayload.text==="I reached my personal goal"')
    assert '24.5' not in p.evaluate('JSON.stringify(window.sharedPayload)')
    # Actual referral signup from a fresh browser context and the share URL.
    q=browser.new_context().new_page();q.goto(payload['url'].replace('https://okifit.okimonkey.com',BASE))
    captured=q.evaluate("JSON.parse(localStorage.getItem('okifit-referral')).code")
    response=q.evaluate("""async code=>{const r=await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'invited@goals.test',password:'password123',referral:code})});return r.status}""",captured);assert response==201
    social=req('/api/social',token=owner['token']);assert social['invited']==1
    p.get_by_role('button',name='Close',exact=True).click()
    p.evaluate("(()=>{const k='fitflow-state-v3',s=JSON.parse(localStorage.getItem(k));s.preferences.language='zh';localStorage.setItem(k,JSON.stringify(s))})()")
    p.reload();p.locator('.goal-item').filter(has=p.get_by_role('heading',name='体脂率 · 20%',exact=True)).get_by_role('button',name='生成目标达成卡').click()
    p.get_by_label('显示数值',exact=True).check();expect(p.locator('.goal-card-image')).to_be_visible()
    with p.expect_download() as download:p.get_by_role('button',name='下载图片',exact=True).click()
    download.value.save_as(OUT/'body-fat-zh.png');p.screenshot(path=str(OUT/'mobile-zh.png'),full_page=True)
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
    browser.close();print('PASS: BMI and measured body fat goals, persistence, EN/ZH mobile, PNG exports, hidden-value sharing, referral signup attribution')
  finally:server.terminate();server.wait(timeout=10)
