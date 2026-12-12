import json,re,time,tempfile,os
from pathlib import Path
from playwright.sync_api import sync_playwright
base=os.environ.get('PWA_UPDATE_BASE','http://127.0.0.1:4182')
fixture=Path('pwa-update-fixture/sw.js')
assert base.startswith('http://127.0.0.1:'), 'Use isolated local fixture server only'
out=Path(os.environ.get('PWA_TEST_OUT','uiux-evidence/pwa'));out.mkdir(parents=True,exist_ok=True)
original=fixture.read_text(encoding='utf-8')
assert 'okifit-pwa-' in original
result=[]
with sync_playwright() as pw:
 ctx=pw.chromium.launch_persistent_context(tempfile.mkdtemp(prefix='okifit-update-qa-'),channel='chrome',headless=True,viewport={'width':390,'height':844},locale='en-US')
 p=ctx.new_page();p.set_default_timeout(15000)
 try:
  p.goto(base);p.wait_for_selector('.onboarding-card');p.wait_for_function('() => !!navigator.serviceWorker.controller')
  p.locator('input[autocomplete=given-name]').fill('Update QA')
  for i in range(3):p.locator('.onboarding-card button[type=submit]').click()
  p.locator('.onboarding-card .primary-button').click();p.wait_for_selector('.main-content')
  p.goto(base+'/train/full-a-1');p.get_by_role('button',name='Start workout').click()
  p.locator('.set-check').first.click()
  fixture.write_text(re.sub(r"const BUILD_ID = [^\n]+",'const BUILD_ID = "qa-next-build"',original,count=1),encoding='utf-8')
  p.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update())")
  p.get_by_role('button',name='Update after workout').wait_for()
  assert p.get_by_role('button',name='Update after workout').is_disabled()
  assert p.locator('.set-check.on').count()>0
  result.append('Update held during active workout')
  p.get_by_role('button',name='Finish and save').click();p.wait_for_url('**/summary/**')
  p.get_by_role('button',name='Update and reopen').click()
  p.wait_for_function("() => !document.querySelector('.pwa-status button') && document.querySelector('h1') !== null")
  p.wait_for_function("() => caches.keys().then(k=>k.includes('okifit-pwa-qa-next-build'))")
  assert p.evaluate("JSON.parse(localStorage.getItem('fitflow-state-v3')).logs.length")>0
  result.append('Update applied after workout; saved workout survived')
  p.screenshot(path=str(out/'04-update.png'),full_page=True)
 finally:
  fixture.write_text(original,encoding='utf-8')
  ctx.close()
(out/'update-results.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print(json.dumps(result))
