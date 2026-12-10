"""Focused real-browser regression, isolated API/SQLite; no external billing calls."""
import json, os, pathlib, subprocess, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright, expect
ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:3301'

def request(path, payload=None, token=None):
    headers = {'Content-Type':'application/json'}
    if token: headers['Authorization']='Bearer '+token
    req = urllib.request.Request(BASE+path, data=None if payload is None else json.dumps(payload).encode(), headers=headers)
    with urllib.request.urlopen(req, timeout=10) as r: return json.load(r)

def layout(p):
    assert p.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), 'horizontal overflow'

with tempfile.TemporaryDirectory() as data:
    env={**os.environ,'PORT':'3301','DATA_DIR':data,'APP_URL':BASE}
    # Explicitly isolate all provider credentials even if the invoking shell contains any.
    for key in list(env):
        if key.startswith(('STRIPE_','AI_','SMTP_','REVENUECAT_')): env.pop(key)
    with open(data+'/server.log','w') as output:
      proc=subprocess.Popen(['node','server/index.mjs'],cwd=ROOT,env=env,stdout=output,stderr=output)
      try:
        for _ in range(100):
            try: urllib.request.urlopen(BASE+'/healthz',timeout=1); break
            except Exception: time.sleep(.1)
        a=request('/api/auth/register',{'email':'owner@test.com','password':'password123'})
        b=request('/api/auth/register',{'email':'member@test.com','password':'password123'})
        js="const{DatabaseSync}=require('node:sqlite'); const d=new DatabaseSync(process.argv[1]);d.prepare(\"UPDATE users SET sub_plan='family',pro_until=? WHERE email='owner@test.com'\").run(Date.now()+86400000);d.close()"
        subprocess.run(['node','-e',js,data+'/fitflow.db'],check=True,capture_output=True)
        request('/api/family',{'email':'member@test.com'},a['token'])
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get('E2E_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
            context=browser.new_context(viewport={'width':360,'height':800},locale='en-US')
            p=context.new_page(); p.set_default_timeout(12000)
            errors=[]; p.on('pageerror',lambda e: errors.append(str(e)))
            p.goto(BASE);p.locator('input[autocomplete=given-name]').fill('Tester')
            p.locator('label:has-text("Weight") input').fill('82');p.locator('button[type=submit]').click()
            p.get_by_text('Lose fat while keeping muscle',exact=True).click()
            p.locator('button[type=submit]').click();p.locator('button[type=submit]').click()
            p.get_by_text('Start training',exact=True).click()
            expect(p.locator('.daily-actions')).to_be_visible();layout(p)
            original=p.evaluate("JSON.parse(localStorage.getItem('fitflow-state-v3')).workouts")
            p.get_by_label('Available time').select_option('15');p.get_by_label('Equipment',exact=True).select_option('bodyweight')
            p.get_by_text('Review adapted session',exact=True).click()
            p.get_by_role('button',name='Start workout',exact=True).click()
            p.wait_for_function("JSON.parse(localStorage.getItem('fitflow-state-v3')).activeSession?.workoutSnapshot")
            snapshot=p.evaluate("JSON.parse(localStorage.getItem('fitflow-state-v3')).activeSession.workoutSnapshot")
            assert snapshot['duration'] <= 15
            p.reload();expect(p.locator('.session-bar')).to_be_visible()
            assert p.locator('.exercise-block').count()==len(snapshot['exercises'])
            assert p.evaluate("JSON.parse(localStorage.getItem('fitflow-state-v3')).workouts")==original
            p.locator('.set-check').first.click()
            p.get_by_role('button',name='Finish and save',exact=True).click()
            p.wait_for_url('**/summary/**');layout(p)
            # Two separate browser accounts exercise real family API (no mocks).
            p.evaluate('(s)=>localStorage.setItem("fitflow-auth",JSON.stringify(s))',a)
            p.goto(BASE+'/family');p.get_by_text('Agree and join shared space',exact=True).click()
            p.get_by_label('Details (include time and place)').fill('Eggs and vegetables')
            p.get_by_role('button',name='Share with family',exact=True).click()
            expect(p.get_by_text('Eggs and vegetables',exact=True)).to_be_visible();layout(p)
            state=p.evaluate("localStorage.getItem('fitflow-state-v3')")
            q=browser.new_context(viewport={'width':360,'height':800}).new_page()
            q.goto(BASE);q.evaluate('([state,auth])=>{localStorage.setItem("fitflow-state-v3",state);localStorage.setItem("fitflow-auth",JSON.stringify(auth))}',[state,b])
            q.goto(BASE+'/family');q.get_by_text('Agree and join shared space',exact=True).click()
            expect(q.get_by_text('Eggs and vegetables',exact=True)).to_be_visible()
            q.get_by_role('button',name='Mark bought',exact=True).click()
            expect(q.get_by_role('button',name='Bought · undo',exact=True)).to_be_visible()
            p.reload();expect(p.get_by_role('button',name='Bought · undo',exact=True)).to_be_visible()
            p.get_by_label('Type',exact=True).select_option('invite')
            p.get_by_label('Details (include time and place)').fill('Walk together at 6 pm')
            p.get_by_role('button',name='Share with family',exact=True).click()
            expect(p.get_by_text('Walk together at 6 pm',exact=True)).to_be_visible()
            q.reload();q.get_by_role('button',name="I'll join",exact=True).click()
            expect(q.get_by_text('1 attending',exact=True)).to_be_visible()
            p.get_by_label('Type',exact=True).select_option('challenge')
            p.get_by_label('Details (include time and place)').fill('Daily stretching')
            p.get_by_role('button',name='Share with family',exact=True).click()
            expect(p.get_by_text('Daily stretching',exact=True)).to_be_visible()
            q.reload();q.get_by_role('button',name='Check in today',exact=True).click()
            expect(q.get_by_text('1 total check-ins',exact=True)).to_be_visible();layout(q)
            # Chinese mobile layout and translated actions.
            p.evaluate("(()=>{const k='fitflow-state-v3',s=JSON.parse(localStorage.getItem(k));s.preferences.language='zh';localStorage.setItem(k,JSON.stringify(s))})()")
            p.reload();expect(p.get_by_role('heading',name='与家人一起坚持')).to_be_visible();layout(p)
            p.goto(BASE);expect(p.get_by_role('heading',name='今天做好这三件事')).to_be_visible();layout(p)
            assert not errors, errors
            browser.close()
            print('PASS: mobile EN/ZH layout, adapt/start/resume/finish, original plan preserved, family opt-in/shopping/invite/challenge across accounts')
      finally:
        proc.terminate();proc.wait(timeout=10)
