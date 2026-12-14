"""Run via e2e/run.py release, with e2e/mocks.mjs and e2e/server.sh."""
import csv
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect


def capture(env, base, out, onboard, register, verify, login, confirm_admin):
    assert base == 'http://127.0.0.1:3300'
    folder = Path(out)
    store = folder / 'store'
    store.mkdir(exist_ok=True)
    index = folder / 'pages.csv'
    index.write_text('file,path,title\n')
    p = env.browser.new_page(viewport={'width':390, 'height':844}, device_scale_factor=3,
                             locale='en-US', timezone_id='America/Los_Angeles')
    p.set_default_timeout(6000)
    print('Local mock services only. Chromium', env.browser.version)
    requests = []
    p.add_init_script("const original=navigator.sendBeacon.bind(navigator); window.sent=[]; navigator.sendBeacon=(url,b)=>{if(url.endsWith('/api/telemetry')) sent.push(b.text()); return original(url,b)}")
    p.on('request', lambda r: requests.append(r))

    def shot(name, promo=False, page=p):
        page.wait_for_timeout(340)
        page.wait_for_function('document.body.innerText.trim().length > 4')
        page.evaluate('window.scrollTo(0,0)')
        page.screenshot(path=folder/(name+'.png'), full_page=True, scale='css', animations='disabled')
        if promo:
            page.screenshot(path=store/(name+'.png'), animations='disabled')
        with index.open('a') as f:
            csv.writer(f).writerow([name+'.png', urlsplit(page.url).path, page.title()])
        print(name, urlsplit(page.url).path)

    def go(path):
        p.goto(base + path)
        p.wait_for_load_state('domcontentloaded')

    go('/')
    p.fill('input[autocomplete=given-name]', 'Alex')
    p.fill('label:has-text("Height") input', '175')
    for n in range(1,4):
        shot('intro-'+str(n))
        p.click('.onboarding-card button[type=submit]')
    shot('intro-4')
    p.click('.onboarding-card .primary-button')
    p.click('.pro-skip')
    p.wait_for_selector('.today-head')
    p.wait_for_selector(".toast", state="hidden")
    shot('today', True)
    for name in ['train','nutrition','progress','profile','install','terms.html','privacypolicy.html',
                 'delete-account','reset-password','verify-email','missing']:
        go('/'+name)
        shot(name, name in ('train','nutrition','progress'))
    go('/workouts/full-a-1')
    p.wait_for_url('**/train/full-a-1')
    shot('workout', True)
    p.get_by_role('button', name='Start workout', exact=True).click()
    p.locator('.set-check').first.click()
    shot('active', True)
    p.get_by_role('button', name='Finish and save', exact=True).click()
    p.wait_for_selector('.summary-hero')
    shot('summary')
    go('/profile')

    def probe(kind):
        p.evaluate("window.dispatchEvent(new ErrorEvent('error',{error:new "+kind+"('private-marker')}))")
        p.wait_for_timeout(320)
        return [r for r in requests if '/api/telemetry' in r.url]

    toggle = p.locator('.toggle-row:has-text("Optional diagnostics")')
    assert not probe('Error')
    toggle.click()
    reports = probe('TypeError')
    assert len(reports)==1 and 'private-marker' not in p.evaluate('Promise.all(sent).then(x=>x.join())')
    shot('consent')
    toggle.click()
    p.reload()
    p.wait_for_selector('.toggle-row')
    assert len(probe('RangeError'))==1
    print('PASS optional diagnostics default off, opt-in, scrubbed, revoked after reload')
    email = 'alex@e2e.test'
    register(p,email)
    verify(p,email)
    for name in ['challenges','community','family','review','coach']:
        go('/'+name)
        shot(name)
    p.fill('.chat-input textarea, .chat-input input','How is my week?')
    send = p.locator('.chat-input .primary-button').first
    prompts = []
    p.once('dialog',lambda d:(prompts.append(d.message),d.dismiss()))
    send.click()
    p.wait_for_timeout(400)
    assert 'third-party AI' in prompts[0] and not any(r.method == 'POST' and '/api/ai/' in r.url for r in requests)
    p.once('dialog',lambda d:d.accept())
    send.click()
    expect(p.locator('.bubble.assistant').last).to_contain_text('Solid week')
    assert len([r for r in requests if r.method == 'POST' and '/api/ai/' in r.url])==1
    print('PASS AI dismissed 0 requests, accepted 1 request')
    go('/pro')
    p.click('.plan-option:has-text("Yearly")')
    shot('plans')
    p.click('.pro-cta')
    expect(p.locator('#plan')).to_contain_text('price_y · 7-day trial')
    shot('mock-checkout')
    p.click('#cancel')
    p.wait_for_selector('text=Checkout canceled')
    p.click('.plan-option:has-text("Yearly")')
    p.click('.pro-cta')
    p.click('#pay')
    owned = p.locator('.pro-hero.owned')
    expect(owned).to_contain_text('Free trial')
    shot('trial')
    q = env.new('restore')
    onboard(q,'Alex')
    login(q,email)
    q.goto(base+'/pro')
    q.wait_for_selector('.pro-hero.owned')
    shot('restore',page=q)
    print('PASS checkout aborted, trial granted, fresh login restores web entitlement')
    for action in ['cancel','end']:
        go('/profile')
        p.click('text=Manage subscription')
        p.click('#'+action)
        p.wait_for_selector('text=Sign out')
        go('/pro')
        if action=='cancel':
            expect(owned).to_contain_text('Trial ends on')
        else:
            p.click('.plan-option:has-text("Yearly")')
            expect(p.locator('.pro-cta')).to_contain_text('Subscribe for $59.99')
        shot(action)
    q.reload()
    q.wait_for_selector('.plan-picker')
    p.click('.plan-option:has-text("Monthly")')
    p.click('.pro-cta')
    expect(p.locator('#plan')).to_contain_text('price_m')
    p.click('#pay')
    p.wait_for_selector('.pro-hero.owned')
    shot('monthly')
    print('PASS cancel retains access, expiry revokes on both clients, no retrial, monthly active')
    hosts = sorted({urlsplit(r.url).hostname for r in requests if r.url.startswith('http')})
    print('Observed free and Pro hosts:',hosts)
    assert hosts == ['127.0.0.1']
    a = env.new('admin',w=1366,h=900)
    onboard(a,'Admin')
    a.request.post(base+"/api/auth/register",data={"email":"admin@e2e.test","password":"password123"})
    confirm_admin(a)
    a.context.clear_cookies()
    a.evaluate('localStorage.removeItem("fitflow-auth")')
    a.reload()
    login(a,'admin@e2e.test')
    a.goto(base+'/admin')
    a.wait_for_selector('.stat-card')
    shot('admin',page=a)
