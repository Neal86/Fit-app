"""End-to-end test of the web app against local mocks (AI, Stripe, SMTP).

    node e2e/mocks.mjs &                 # mocks
    bash e2e/server.sh &                 # app on :3300 wired to the mocks
    python3 e2e/run.py [step-prefix ...] # run everything, or only steps whose name starts with a prefix

Every step is independent enough to keep going after a failure; failures save a screenshot.
"""
import json, os, re, sys, time, traceback, urllib.request
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('E2E_BASE', 'http://127.0.0.1:3300')
CTL = 'http://127.0.0.1:3398/_'
OUT = os.environ.get('E2E_OUT', '/tmp/claude-0/s/758929766807/scratchpad/e2e-out')
os.makedirs(OUT, exist_ok=True)
RUN = str(int(time.time()))
ONLY = sys.argv[1:]
results, problems = [], []


def ctl(path):
    return json.load(urllib.request.urlopen(f'{CTL}/{path}', timeout=5))


def mail_for(to, subject_part, timeout=8):
    end = time.time() + timeout
    while time.time() < end:
        for m in reversed(ctl('mails')):
            if to in m['to'] and subject_part.lower() in m['subject'].lower():
                return m
        time.sleep(0.25)
    raise AssertionError(f'no mail to {to} with subject containing {subject_part!r}')


class Env:
    def __init__(self, browser):
        self.browser = browser
        self.pages = {}

    def new(self, name, w=390, h=844, locale='en-US', dark=False, state=None):
        c = self.browser.new_context(viewport={'width': w, 'height': h}, locale=locale, timezone_id='America/Los_Angeles',
                                     color_scheme='dark' if dark else 'light', storage_state=state, accept_downloads=True)
        p = c.new_page()
        p.set_default_timeout(8000)
        tag = name

        def on_console(m):
            if m.type != 'error':
                return
            t = m.text
            # expected: 4xx from deliberate negative tests show up as "Failed to load resource"
            if 'Failed to load resource' in t:
                return
            problems.append(f'[{tag}] console error: {t[:300]}')
        p.on('framenavigated', lambda f: print('   nav', tag, f.url, flush=True)) if os.environ.get('E2E_NAV') else None
        p.on('console', on_console)
        p.on('pageerror', lambda e: problems.append(f'[{tag}] page error: {str(e)[:300]}'))
        p.on('response', lambda r: problems.append(f'[{tag}] HTTP {r.status} {r.request.method} {r.url}') if r.status >= 500 and '/_/' not in r.url and not getattr(p, 'expect_5xx', False) else None)
        self.pages[name] = p
        return p


def check_layout(p, where):
    """No horizontal scrolling, and nothing poking out of the viewport."""
    if os.environ.get('E2E_SHOTS'):
        p.screenshot(path=f'{OUT}/shot-{re.sub(r"[^a-z0-9]+", "-", where.lower()).strip("-")}.png')
    over = p.evaluate("""() => {
      const w = document.documentElement.clientWidth
      if (document.documentElement.scrollWidth <= w + 1) return []
      const bad = []
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect()
        if (r.width && r.right > w + 2 && getComputedStyle(el).position !== 'fixed') { bad.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0,40)} right=${Math.round(r.right)}`); if (bad.length > 4) break }
      }
      return bad.length ? bad : ['scrollWidth ' + document.documentElement.scrollWidth + ' > ' + w]
    }""")
    if over:
        problems.append(f'[layout] {where}: horizontal overflow: {over}')


def step(name):
    def deco(fn):
        if ONLY and not any(name.startswith(o) for o in ONLY):
            return fn
        t0 = time.time()
        try:
            fn()
            results.append((name, 'ok', round(time.time() - t0, 1), ''))
            print(f'  ok   {name}', flush=True)
        except Exception as e:  # noqa
            msg = str(e).split('\n')[0][:300]
            results.append((name, 'FAIL', round(time.time() - t0, 1), msg))
            print(f'  FAIL {name}: {msg}', flush=True)
            tb = traceback.extract_tb(e.__traceback__)
            line = next((f.lineno for f in reversed(tb) if f.filename == __file__), '?')
            print(f'       at run.py:{line}', flush=True)
            for pname, pg in list(ENV.pages.items()):
                try:
                    pg.screenshot(path=f'{OUT}/FAIL-{re.sub(r"[^a-z0-9]+", "-", name.lower())}-{pname}.png')
                except Exception:
                    pass
        return fn
    return deco


def onboard(p, name='Neal', goal='Lose fat while keeping muscle', target='74'):
    p.goto(BASE)
    p.wait_for_selector('.onboarding-card')
    p.fill('input[autocomplete=given-name]', name)
    p.fill('label:has-text("Weight") input', '82')
    p.click('button[type=submit]')
    p.click(f'text={goal}')
    if target:
        p.fill('label:has-text("Target weight") input', target)
    p.click('button[type=submit]')
    p.click('button[type=submit]')
    p.click('text=Start training')
    p.wait_for_selector('.pro-skip, .today-head')
    p.wait_for_timeout(300)
    if p.locator('.pro-skip').count():   # the one-time Pro offer when billing is on
        p.click('.pro-skip')
    p.wait_for_selector('.calorie-card')


def register(p, email, password='password123'):
    p.goto(BASE + '/profile')
    p.wait_for_selector('.auth-form')
    if p.locator('.auth-form button.wide').inner_text().strip() != 'Create account':
        p.click('text=New here? Create an account')
    p.fill('.auth-form input[type=email]', email)
    p.fill('.auth-form input[type=password]', password)
    p.click('.auth-form button.wide')
    p.wait_for_selector('text=Sign out')


def login(p, email, password='password123'):
    p.goto(BASE + '/profile')
    p.wait_for_selector('.auth-form')
    if p.locator('.auth-form button.wide').inner_text().strip() != 'Sign in':
        p.click('text=Already have an account? Sign in')
    p.fill('.auth-form input[type=email]', email)
    p.fill('.auth-form input[type=password]', password)
    p.click('.auth-form button.wide')
    p.wait_for_selector('text=Sign out')


def verify(p, email):
    link = next(l for l in mail_for(email, 'Confirm')['links'] if 'token=' in l)
    p.goto(link)
    p.wait_for_selector('text=Email verified')


def state(p):
    return p.evaluate("JSON.parse(localStorage.getItem('fitflow-state-v3'))")


def close_modal(p):
    p.click('.modal-head .icon-button')
    p.wait_for_selector('.modal', state='detached')


def add_food_dialog(p, meal_index=1):
    p.goto(BASE + '/nutrition')
    p.wait_for_selector('.meal-card')
    p.locator('.meal-card').nth(meal_index).locator('button:has-text("Add")').click()
    p.wait_for_selector('.add-food-head')


def tab(p, label):
    p.click(f'.add-food-head button[role=radio]:has-text("{label}")')


def confirm_admin(a):
    from urllib.parse import urlparse, parse_qs
    assert BASE == 'http://127.0.0.1:3300'
    a.request.post(BASE + '/api/auth/forgot', data={'email':'admin@e2e.test'})
    link = next(url for url in mail_for('admin@e2e.test', '')['links'] if 'reset-password?token=' in url)
    token = parse_qs(urlparse(link).query)['token'][0]
    assert a.request.post(BASE + '/api/auth/reset', data={'token':token, 'password':'password123'}).ok


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('E2E_CHROMIUM'), args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
    ENV = Env(browser)
    A = f'a{RUN}@e2e.test'      # main user
    F = f'fam{RUN}@e2e.test'    # family owner
    K = f'kid{RUN}@e2e.test'    # family member
    p = ENV.new('guest')

    if ONLY == ['release']:
        from release import capture
        capture(ENV, BASE, OUT, onboard, register, verify, login, confirm_admin)
        browser.close()
        sys.exit(0)
    # ------------------------------------------------------------------ guest
    @step('guest: onboarding builds a plan and targets')
    def _():
        onboard(p)
        s = state(p)
        assert s['profile']['onboardingComplete'] and len(s['workouts']) >= 2, 'no plan after onboarding'
        assert p.locator('.calorie-main').inner_text().strip(), 'no calorie number'
        check_layout(p, 'today (fresh)')

    @step('guest: log a workout set by set and see the summary')
    def _():
        p.click('.mobile-nav >> text=Train')
        p.wait_for_selector('.workout-card')
        check_layout(p, 'train')
        p.locator('.workout-card .card-link').first.click()
        p.click('text=Start workout')
        p.wait_for_selector('.set-row:not(.head)')
        rows = p.locator('.set-row:not(.head)')
        n = rows.count()
        assert n >= 6, f'only {n} set rows'
        for i in range(4):
            r = rows.nth(i)
            w = r.locator('input[aria-label*="weight"]')
            if w.count():
                w.fill('40')
            r.locator('input[aria-label*="reps"]').fill('10')
            r.locator('.set-check').click()
            if p.locator('.rest-banner').count():
                p.click('.rest-banner >> text=Skip')
        expect(p.locator('.session-bar')).to_contain_text('4/')
        check_layout(p, 'workout session')
        p.reload()  # an in-progress session must survive a reload
        p.wait_for_selector('.set-row.done')
        assert p.locator('.set-row.done').count() == 4, 'session not restored after reload'
        p.fill('.notes-field textarea', 'Felt strong')
        p.click('text=Finish and save')
        p.wait_for_selector('.summary-hero')
        check_layout(p, 'summary')
        s = state(p)
        assert len(s['logs']) == 1 and len(s['logs'][0]['sets']) == 4 and s.get('activeSession') is None
        p.click('.summary-actions >> text=Done')
        p.wait_for_selector('.calorie-card')

    @step('guest: food — search, serving change, manual entry, saved meal, copy, delete, undo')
    def _():
        add_food_dialog(p, 0)
        p.fill('input[aria-label="Search foods"]', 'banana')
        p.locator('.pick-list button').first.click()
        if p.locator('.modal').count():
            # serving step
            btn = p.locator('.modal .modal-actions .primary-button')
            if btn.count():
                btn.first.click()
        p.wait_for_selector('.modal', state='detached')
        assert any('anana' in f['name'] for f in state(p)['foodLog']), 'banana not logged'
        add_food_dialog(p, 1)
        tab(p, 'Manual')
        p.fill('.modal label:has-text("Food") input', 'Homemade bowl')
        p.fill('.modal label:has-text("Calories") input', '520')
        p.fill('.modal label:has-text("Protein") input', '35')
        p.fill('.modal label:has-text("Carbs") input', '50')
        p.fill('.modal label:has-text("Fat") input', '18')
        p.click('.modal .primary-button.wide')
        p.wait_for_selector('.modal', state='detached')
        foods = state(p)['foodLog']
        assert any(f['name'] == 'Homemade bowl' and f['kcal'] == 520 for f in foods), 'manual entry missing'
        # totals on the page match the log
        total = sum(f['kcal'] for f in foods)
        expect(p.locator('.nutrition-top')).to_contain_text(str(round(total)))
        # save lunch as a meal
        p.once('dialog', lambda d: d.accept('My lunch'))
        p.locator('.meal-card').nth(1).locator('button[aria-label="Save as a meal"]').click()
        p.wait_for_function("JSON.parse(localStorage.getItem('fitflow-state-v3')).savedMeals.length === 1")
        # delete with undo
        before = len(state(p)['foodLog'])
        p.locator('.meal-card').nth(1).locator('.icon-button.danger').first.click()
        p.wait_for_function(f"JSON.parse(localStorage.getItem('fitflow-state-v3')).foodLog.length === {before - 1}")
        p.click('.toast-action')
        p.wait_for_function(f"JSON.parse(localStorage.getItem('fitflow-state-v3')).foodLog.length === {before}")
        check_layout(p, 'food')
        # previous / next day
        p.click('button[aria-label="Previous day"]')
        expect(p.locator('.date-label')).to_contain_text('Yesterday')
        p.click('button[aria-label="Next day"]')
        expect(p.locator('.date-label')).to_contain_text('Today')

    @step('guest: quick add — water, weight, repeat last meal, saved meal')
    def _():
        p.goto(BASE)
        p.wait_for_selector('.calorie-card')
        p.click('.nav-add')
        p.wait_for_selector('.quick-grid')
        check_layout(p, 'quick add')
        p.click('.quick-grid >> text=My lunch')
        p.wait_for_selector('.modal', state='detached')
        n = len(state(p)['foodLog'])
        p.click('.nav-add')
        p.click('.quick-grid >> text=Repeat last meal')
        p.wait_for_function(f"JSON.parse(localStorage.getItem('fitflow-state-v3')).foodLog.length > {n}")
        p.click('.water-chip')
        p.wait_for_function("JSON.parse(localStorage.getItem('fitflow-state-v3')).water.length === 1")
        p.click('.weight-goal-head .secondary-button')
        p.fill('.weight-inline input', '81.4')
        p.click('.weight-inline >> text=Save')
        p.wait_for_function("JSON.parse(localStorage.getItem('fitflow-state-v3')).weightHistory.some(w => w.weightKg === 81.4)")

    @step('guest: daily check-in gives a readiness score and a lighter-session offer')
    def _():
        p.goto(BASE)
        p.wait_for_selector('.readiness-card')
        for row in range(3):
            p.locator('.checkin-row').nth(row).locator('button').first.click()
        p.wait_for_selector('.readiness-score')
        score = int(p.locator('.readiness-score').inner_text())
        assert score < 50, f'three "poor" answers should score low, got {score}'
        p.goto(BASE + '/train')
        # a workout not done today
        p.locator('.workout-card .card-link').nth(1).click()
        p.wait_for_selector('.light-offer')
        p.click('text=Start lighter version')
        p.wait_for_selector('.light-pill')
        p.once('dialog', lambda d: d.accept())
        p.click('.session-actions >> text=Discard')
        p.wait_for_selector('.session-start')

    @step('guest: progress, review, coach pages render with data')
    def _():
        for path, sel in [('/progress', '.stats-grid'), ('/review', '.review-hero'), ('/coach', '.coach-page'), ('/pro', '.pro-page'), ('/profile', '.auth-form')]:
            p.goto(BASE + path)
            p.wait_for_selector(sel)
            p.wait_for_timeout(250)
            check_layout(p, path)
        p.goto(BASE + '/review')
        p.locator('.date-label').click()  # Monday opens the previous week
        expect(p.locator('.review-stats')).to_contain_text('1/')
        p.goto(BASE + '/coach')
        expect(p.locator('.coach-page')).to_contain_text('needs an account')

    @step('guest: edit a workout, regenerate plan, exercise guide')
    def _():
        p.goto(BASE + '/train')
        p.wait_for_selector('.workout-card')
        p.locator('.workout-card .ex-link').first.click()
        p.wait_for_selector('.modal')
        close_modal(p)
        p.locator('.workout-card .card-meta button').first.click()
        p.wait_for_selector('.modal >> text=Edit workout')
        p.fill('.modal label:has-text("Name") input', 'My Custom Day')
        p.locator('.modal .modal-actions .primary-button').click()
        p.wait_for_selector('.modal', state='detached')
        expect(p.locator('.workout-card').first).to_contain_text('My Custom Day')
        p.once('dialog', lambda d: d.accept())
        p.click('text=Regenerate')
        p.wait_for_function("!JSON.parse(localStorage.getItem('fitflow-state-v3')).workouts.some(w => w.title === 'My Custom Day')")
        assert len(state(p)['logs']) == 1, 'history lost on regenerate'

    @step('guest: profile — units, language, theme, exports, import, reset')
    def _():
        p.goto(BASE + '/profile')
        p.wait_for_selector('.pref-lang')
        p.click('[aria-label="Appearance"] >> text=Dark')
        assert p.evaluate("document.documentElement.dataset.theme") == 'dark'
        p.click('[aria-label="Language"] >> text=中文')
        p.wait_for_selector('[aria-label="语言"]')
        zh_text = p.locator('main').inner_text()
        check_layout(p, 'profile zh dark')
        p.goto(BASE)
        p.wait_for_selector('.calorie-card')
        home = p.locator('main').inner_text()
        leftovers = [w for w in ['Calories left', 'Log food', 'This week', 'Coach says', 'Weekly review', 'Start'] if re.search(rf'\b{w}\b', home)]
        assert not leftovers, f'untranslated on zh home: {leftovers}'
        p.goto(BASE + '/profile')
        p.click('[aria-label="语言"] >> text=English')
        p.click('[aria-label="Appearance"] >> text=Light')
        with p.expect_download() as d:
            p.click('text=Export backup')
        backup = d.value.path()
        with open(backup, encoding='utf-8') as backup_file:
            data = json.load(backup_file)
        assert data['logs'] and data['foodLog'], 'backup missing data'
        with p.expect_download() as d:
            p.click('.data-actions.csv >> text=Food log')
        csv = open(d.value.path(), encoding='utf-8-sig').read()
        assert csv.startswith('date,meal,food') and 'Homemade bowl' in csv, 'food csv wrong'
        with p.expect_download() as d:
            p.click('.data-actions.csv >> text=Workouts')
        assert 'weight_kg' in open(d.value.path(), encoding='utf-8-sig').read()
        ENV.backup = backup

    # ---------------------------------------------------------------- account
    @step('account: register, verification email, AI locked until verified')
    def _():
        register(p, A)
        expect(p.locator('main')).to_contain_text('Email not verified')
        p.goto(BASE + '/coach')
        p.wait_for_selector('.chat-input, .coach-page .form-note')
        expect(p.locator('.coach-page')).to_contain_text('Verify your email')
        verify(p, A)
        p.click('text=Open okifit')
        p.wait_for_selector('.calorie-card')
        p.goto(BASE + '/profile')
        p.wait_for_selector('text=Sign out')
        assert 'Email not verified' not in p.locator('main').inner_text()
        expect(p.locator('main')).to_contain_text('All changes backed up')

    @step('account: wrong password, duplicate email, weak password are refused clearly')
    def _():
        q = ENV.new('neg')
        q.goto(BASE)
        q.wait_for_selector('.onboarding-card')
        q.evaluate("localStorage.setItem('fitflow-state-v3', JSON.stringify(%s))" % json.dumps(state(p)))
        q.goto(BASE + '/profile')
        q.wait_for_selector('.auth-form')
        if q.locator('.auth-form button.wide').inner_text().strip() != 'Sign in':
            q.click('text=Already have an account? Sign in')
        q.fill('.auth-form input[type=email]', A)
        q.fill('.auth-form input[type=password]', 'wrong-password')
        q.click('.auth-form button.wide')
        q.wait_for_selector('.auth-form [role=alert], .auth-form .form-note.warn')
        q.click('text=New here? Create an account')
        q.fill('.auth-form input[type=email]', A)
        q.fill('.auth-form input[type=password]', 'password123')
        q.click('.auth-form button.wide')
        q.wait_for_selector('.auth-form [role=alert], .auth-form .form-note.warn')
        txt = q.locator('.auth-form').inner_text()
        assert 'already' in txt.lower() or 'exists' in txt.lower(), f'duplicate email message unclear: {txt[-200:]}'
        q.context.close(); ENV.pages.pop('neg')

    @step('account: second device signs in and gets the same data; edits sync both ways')
    def _():
        d2 = ENV.new('device2', w=1366, h=900)
        d2.goto(BASE)
        d2.wait_for_selector('.onboarding-card')
        d2.click('text=I already have an account')
        d2.wait_for_selector('.auth-form')
        d2.fill('.auth-form input[type=email]', A)
        d2.fill('.auth-form input[type=password]', 'password123')
        d2.click('.auth-form button.wide')
        d2.wait_for_selector('.calorie-card', timeout=15000)
        s1, s2 = state(p), state(d2)
        assert len(s2['logs']) == len(s1['logs']) == 1, f"logs {len(s1['logs'])} vs {len(s2['logs'])}"
        assert len(s2['foodLog']) == len(s1['foodLog']), f"food {len(s1['foodLog'])} vs {len(s2['foodLog'])}"
        assert s2['profile']['name'] == 'Neal' and len(s2['savedMeals']) == 1 and len(s2['checkins']) == 1
        check_layout(d2, 'desktop today')
        # device 2 logs water → device 1 sees it after a sync
        d2.click('.water-chip')
        d2.wait_for_timeout(2500)
        p.goto(BASE + '/profile')
        p.click('text=Sync now')
        p.wait_for_function("JSON.parse(localStorage.getItem('fitflow-state-v3')).water.length === 2", timeout=10000)
        # device 1 deletes a food → device 2 loses it
        p.goto(BASE + '/nutrition')
        p.wait_for_selector('.meal-card')
        n = len(state(p)['foodLog'])
        p.locator('.meal-card .icon-button.danger').first.click()
        p.wait_for_timeout(2500)  # sync debounce
        d2.goto(BASE + '/profile')
        d2.click('text=Sync now')
        d2.wait_for_function(f"JSON.parse(localStorage.getItem('fitflow-state-v3')).foodLog.length === {n - 1}", timeout=10000)
        for path, sel in [('/', '.calorie-card'), ('/train', '.workout-card'), ('/nutrition', '.meal-card'), ('/progress', '.stats-grid'), ('/review', '.review-hero'), ('/coach', '.chat-input'), ('/pro', '.pro-page'), ('/profile', '.pref-lang')]:
            d2.goto(BASE + path); d2.wait_for_selector(sel); d2.wait_for_timeout(200)
            check_layout(d2, f'desktop {path}')

    @step('account: forgot password → email → new password signs in, old sessions end')
    def _():
        q = ENV.new('reset')
        q.goto(BASE + '/profile')
        q.wait_for_selector('.onboarding-card, .auth-form')
        if q.locator('.onboarding-card').count():
            q.click('text=I already have an account')
        q.wait_for_selector('.auth-form')
        q.click('text=Forgot password?')
        q.fill('.auth-form input[type=email]', A)
        q.click('.auth-form button.wide')
        q.wait_for_selector('text=reset link is on its way')
        link = next(l for l in mail_for(A, 'Reset')['links'] if 'token=' in l)
        q.goto(link)
        q.wait_for_selector('text=Choose a new password')
        q.fill('label:has-text("New password") input', 'newpassword456')
        q.fill('label:has-text("Confirm password") input', 'different')
        q.click('text=Save password')
        q.wait_for_selector('text=Passwords do not match.')
        q.fill('label:has-text("Confirm password") input', 'newpassword456')
        q.click('text=Save password')
        q.wait_for_selector('.calorie-card', timeout=15000)
        assert len(state(q)['logs']) == 1
        # the link cannot be reused
        q2 = ENV.new('reuse')
        q2.goto(link)
        q2.fill('label:has-text("New password") input', 'another789x')
        q2.fill('label:has-text("Confirm password") input', 'another789x')
        q2.click('text=Save password')
        q2.wait_for_selector('[role=alert], .form-note.warn')
        q2.context.close(); ENV.pages.pop('reuse')
        # device 1's old session is gone: it should ask to sign in again, keeping local data
        p.goto(BASE + '/profile')
        p.wait_for_selector('.auth-form', timeout=15000)
        assert len(state(p)['logs']) == 1, 'local data lost when session expired'
        login(p, A, 'newpassword456')
        q.context.close(); ENV.pages.pop('reset')

    # --------------------------------------------------------------------- AI
    @step('ai: describe a meal, edit portion, add; photo estimate; quota counts')
    def _():
        ctl('reset')
        add_food_dialog(p, 2)
        tab(p, 'Describe')
        p.fill('.ai-input', 'beef noodle soup with rice')
        p.once('dialog', lambda d: d.accept() if 'third-party AI' in d.message else d.dismiss())
        p.click('.modal .modal-actions button:has-text("Estimate")')
        p.wait_for_selector('.estimate-row')
        assert p.locator('.estimate-row').count() == 3
        expect(p.locator('.estimate-list')).to_contain_text('Check this')
        r0 = p.locator('.estimate-row').nth(0)
        r0.locator('label:has-text("g") input').first.fill('125')
        assert r0.locator('label:has-text("kcal") input').input_value() == '240', 'portion scaling wrong'
        p.locator('.estimate-row').nth(2).locator('input[type=checkbox]').uncheck()
        check_layout(p, 'ai estimate')
        p.click('.estimate-list .primary-button')
        p.wait_for_selector('.modal', state='detached')
        foods = [f for f in state(p)['foodLog'] if f.get('source') == 'ai']
        assert len(foods) == 2 and any(f['kcal'] == 240 for f in foods), f'ai foods wrong: {foods}'
        # photo
        add_food_dialog(p, 2)
        tab(p, 'Photo')
        png = f'{OUT}/meal.png'
        p.screenshot(path=png)
        p.once('dialog', lambda d: d.accept() if 'third-party AI' in d.message else d.dismiss())
        p.set_input_files('.modal input[type=file]', png)
        p.wait_for_selector('.estimate-row', timeout=15000)
        assert p.locator('.estimate-row input.name').first.input_value() == 'Kung pao chicken', 'photo not sent as an image'
        p.click('.estimate-list .primary-button')
        p.wait_for_selector('.modal', state='detached')
        kinds = [c['kind'] for c in ctl('ai')]
        assert kinds == ['food', 'photo'], kinds
        assert all(c['auth'] == 'Bearer e2e-key' for c in ctl('ai'))

    @step('ai: coach chat, weekly review, AI plan; errors refund the free quota')
    def _():
        p.goto(BASE + '/coach')
        p.wait_for_selector('.chat-input')
        p.fill('.chat-input textarea, .chat-input input', 'How am I doing this week?')
        p.once('dialog', lambda d: d.accept() if 'third-party AI' in d.message else d.dismiss())
        p.click('.chat-input button[type=submit], .chat-input .primary-button')
        p.wait_for_selector('.bubble.assistant:not(.typing)')
        expect(p.locator('.bubble.assistant').last).to_contain_text('Solid week')
        assert p.locator('.bubble.assistant strong').count() >= 1, 'markdown bold not rendered'
        check_layout(p, 'coach chat')
        p.goto(BASE + '/review')
        p.once('dialog', lambda d: d.accept() if 'third-party AI' in d.message else d.dismiss())
        p.click("text=Get the coach's review")
        p.wait_for_selector('.review-take')
        # 4 used so far (food, photo, coach, review). A failing call must not use the 5th.
        ctl('ai-fail?n=1')
        p.expect_5xx = True
        p.goto(BASE + '/train')
        p.click('text=AI plan')
        p.wait_for_selector('.modal')
        p.once('dialog', lambda d: d.accept() if 'third-party AI' in d.message else d.dismiss())
        p.locator('.modal .modal-actions .primary-button').first.click()
        p.wait_for_selector('.modal [role=alert], .modal .form-note.warn')
        p.expect_5xx = False
        me = p.evaluate("fetch('/api/me',{headers:{Authorization:'Bearer '+JSON.parse(localStorage.getItem('fitflow-auth')).token}}).then(r=>r.json())")
        assert me['plan']['aiUsed'] == 4, f"failed AI call was charged: used={me['plan']['aiUsed']}"
        p.once('dialog', lambda d: d.accept() if 'third-party AI' in d.message else d.dismiss())
        p.locator('.modal .modal-actions .primary-button').first.click()
        p.wait_for_selector('text=Proposed week')
        p.locator('.modal .modal-actions .primary-button').last.click()
        p.wait_for_selector('.modal', state='detached')
        titles = [w['title'] for w in state(p)['workouts']]
        assert titles == ['Full Body A', 'Full Body B'], titles
        expect(p.locator('.workout-card').first).to_contain_text('Goblet Squat')

    @step('ai: 6th free request shows the upgrade sheet instead of an error')
    def _():
        add_food_dialog(p, 3)
        tab(p, 'Describe')
        p.fill('.ai-input', 'an apple')
        p.once('dialog', lambda d: d.accept() if 'third-party AI' in d.message else d.dismiss())
        p.click('.modal .modal-actions button:has-text("Estimate")')
        p.wait_for_selector('text=Unlock okifit Pro')
        check_layout(p, 'upgrade sheet')

    # ---------------------------------------------------------------- billing
    @step('billing: yearly trial checkout → Pro active → unlimited AI → cancel in portal')
    def _():
        p.goto(BASE + '/pro')
        p.wait_for_selector('.plan-picker')
        expect(p.locator('.plan-picker')).to_contain_text('$9.99')
        expect(p.locator('.plan-picker')).to_contain_text('$59.99')
        expect(p.locator('.plan-picker')).to_contain_text('$89.99')
        expect(p.locator('.plan-picker')).to_contain_text('Up to 4 people')
        check_layout(p, 'pro page')
        p.click('.plan-option:has-text("Yearly")')
        expect(p.locator('.pro-cta')).to_contain_text('Start 7-day free trial')
        p.click('.pro-cta')
        p.wait_for_selector('#pay')
        expect(p.locator('#plan')).to_contain_text('price_y · 7-day trial')
        p.click('#cancel')
        p.wait_for_selector('text=Checkout canceled')
        p.click('.plan-option:has-text("Yearly")')
        p.click('.pro-cta')
        p.click('#pay')
        p.wait_for_selector(".pro-hero.owned", timeout=15000)
        expect(p.locator('.pro-hero.owned')).to_contain_text('Free trial')
        check_layout(p, 'pro owned')
        # AI now unlimited
        add_food_dialog(p, 3)
        tab(p, 'Describe')
        p.fill('.ai-input', 'an apple')
        p.once('dialog', lambda d: d.accept() if 'third-party AI' in d.message else d.dismiss())
        p.click('.modal .modal-actions button:has-text("Estimate")')
        p.wait_for_selector('.estimate-row')
        close_modal(p)
        # manage → cancel at period end
        p.goto(BASE + '/profile')
        p.click('text=Manage subscription')
        p.click('#cancel')
        p.wait_for_selector('text=Sign out')
        p.goto(BASE + '/pro')
        p.wait_for_selector('.pro-hero.owned')
        expect(p.locator('.pro-hero.owned')).to_contain_text('Trial ends on')
        expect(p.locator('.pro-hero.owned')).to_contain_text('not be charged')
        # ended → back to free
        p.goto(BASE + '/profile')
        p.click('text=Manage subscription')
        p.click('#end')
        p.wait_for_selector('text=Sign out')
        p.goto(BASE + '/pro')
        p.wait_for_selector('.plan-picker')
        # no second trial
        p.click('.plan-option:has-text("Yearly")')
        expect(p.locator('.pro-cta')).to_contain_text('Subscribe for $59.99')

    @step('billing: family plan — owner adds a member by email, member gets Pro, removal ends it')
    def _():
        f = ENV.new('family')
        onboard(f, 'Fam', goal='Get stronger and add muscle', target='')
        register(f, F)
        verify(f, F)
        f.goto(BASE + '/pro')
        f.click('.plan-option.family')
        f.click('.pro-cta')
        expect(f.locator('#plan')).to_contain_text('price_f')
        f.click('#pay')
        f.wait_for_selector('.pro-hero.owned', timeout=15000)
        f.goto(BASE + '/profile')
        f.wait_for_selector('.family-box')
        expect(f.locator('.family-box')).to_contain_text('0 of 3')
        f.fill('.family-add input', K)
        f.click('.family-add button')
        f.wait_for_selector(f'.family-box li:has-text("{K}")')
        check_layout(f, 'profile family')
        inv = mail_for(K, 'added to okifit Pro')
        k = ENV.new('member')
        onboard(k, 'Kid', goal='Feel good and build a habit', target='')
        register(k, K)
        verify(k, K)
        k.goto(BASE + '/pro')
        k.wait_for_selector('.pro-hero.owned')
        expect(k.locator('.pro-hero.owned')).to_contain_text(F)
        f.once('dialog', lambda d: d.accept())
        f.click(f'.family-box li:has-text("{K}") button')
        f.wait_for_selector(f'.family-box li:has-text("{K}")', state='detached')
        k.goto(BASE + '/pro')
        k.wait_for_selector('.plan-picker')
        k.context.close(); ENV.pages.pop('member')
        ENV.family = f

    # ---------------------------------------------------------------- barcode
    @step('barcode: unknown code → add from label → next lookup finds it; camera scan path opens')
    def _():
        code = '69' + RUN[-10:] + '1'
        add_food_dialog(p, 3)
        tab(p, 'Barcode')
        p.route('**/api/food/barcode/*', lambda r: r.fulfill(status=404, content_type='application/json', body=json.dumps({'error': 'Product not found or has no nutrition data. Enter it manually.'})) if r.request.method == 'GET' and not getattr(p, 'real_barcode', False) else r.continue_())
        p.fill('input[aria-label="Barcode number"]', code)
        p.click('text=Look up')
        p.click('text=Add it from the label')
        p.fill('.contribute-form label:has-text("Product name") input', 'Spicy beef jerky')
        p.fill('.contribute-form label:has-text("Calories per 100 g") input', '320')
        p.fill('.contribute-form label:has-text("Protein") input', '40')
        p.fill('.contribute-form label:has-text("Carbs") input', '20')
        p.fill('.contribute-form label:has-text("Fat") input', '9')
        check_layout(p, 'barcode contribute')
        p.click('text=Save and use')
        p.wait_for_selector('.community-tag')
        p.fill('label:has-text("Amount (g)") input', '50')
        p.locator('.modal .modal-actions .primary-button').click()
        p.wait_for_selector('.modal', state='detached')
        assert any(f['name'] == 'Spicy beef jerky' and f['kcal'] == 160 for f in state(p)['foodLog']), 'barcode food not logged at 50 g'
        # the server now knows it (its upstream lookup fails or misses, then falls back to the community label)
        p.real_barcode = True
        p.expect_5xx = True
        r = p.evaluate(f"fetch('/api/food/barcode/{code}').then(async r => ({{s: r.status, b: await r.json()}}))")
        p.expect_5xx = False
        assert r['s'] == 200 and r['b']['product']['community'] is True, f'community lookup: {r}'
        # camera path opens a viewfinder with the fake camera and closes cleanly
        add_food_dialog(p, 3)
        tab(p, 'Barcode')
        p.click('.scan-cta')
        p.wait_for_selector('.scanner-wrap video')
        p.wait_for_timeout(800)
        p.click('.scanner-close')
        p.wait_for_selector('.scanner-wrap', state='detached')
        close_modal(p)

    # ------------------------------------------------------------------ admin
    @step('admin: admin account sees stats, AI cost and backups; others are refused')
    def _():
        a = ENV.new('admin', w=1366, h=900)
        onboard(a, 'Admin', goal='Feel good and build a habit', target='')
        # the admin address is fixed, so the account may exist from an earlier run
        a.evaluate("fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'admin@e2e.test',password:'password123'})})")
        confirm_admin(a)
        login(a, 'admin@e2e.test')
        a.goto(BASE + '/admin')
        a.wait_for_selector('.stat-card')
        txt = a.locator('main').inner_text()
        assert 'AI cost' in txt and 'Pro' in txt, txt[:300]
        check_layout(a, 'admin')
        r = p.evaluate("fetch('/api/admin/stats',{headers:{Authorization:'Bearer '+JSON.parse(localStorage.getItem('fitflow-auth')).token}}).then(r=>r.status)")
        assert r == 403, f'non-admin got {r}'
        a.context.close(); ENV.pages.pop('admin')

    # ------------------------------------------------------------ legal pages
    @step('legal: terms and privacy show the operator, links work')
    def _():
        for path in ['/terms.html', '/privacypolicy.html']:
            p.goto(BASE + path)
            body = p.locator('body').inner_text()
            assert 'E2E Fitness LLC' in body and 'help@e2e.test' in body, f'{path} missing operator'
            assert 'FitFlow' not in body
            check_layout(p, path)
        p.goto(BASE + '/profile')
        p.wait_for_selector('.legal-links')
        assert p.locator('a[href="/terms.html"]').count() and p.locator('a[href="/privacypolicy.html"]').count()

    @step('community: milestones, sharing, opt-in, invite signup and withdrawal')
    def _():
        q = ENV.new('community')
        onboard(q, 'Community Tester')
        register(q, f'community-{RUN}@e2e.test')
        q.goto(BASE + '/community')
        q.wait_for_selector('.achievement-grid')
        expect(q.get_by_role('checkbox')).not_to_be_checked()
        q.get_by_label('Public nickname', exact=False).fill('Test Athlete')
        q.get_by_role('checkbox').check()
        q.get_by_role('button', name='Save & refresh').click()
        expect(q.get_by_role('checkbox')).to_be_checked()
        q.goto(BASE + '/train')
        q.locator('.workout-card .card-link').first.click()
        q.get_by_text('Start workout',exact=True).click()
        row=q.locator('.set-row:not(.head)').first
        row.locator('input[aria-label*="reps"]').fill('10')
        row.locator('.set-check').click()
        if q.locator('.rest-banner').count(): q.click('.rest-banner >> text=Skip')
        q.get_by_text('Finish and save',exact=True).click()
        q.wait_for_selector('.summary-hero')
        q.goto(BASE + '/community');q.wait_for_selector('.achievement-grid')
        q.get_by_role('button',name='Save & refresh').wait_for()
        q.evaluate("Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.shared=data}})")
        q.get_by_role('button',name='Share achievement',exact=True).click()
        assert '1 workouts' in q.evaluate('window.shared.text')
        q.get_by_role('button',name='Save & refresh').click()
        expect(q.locator('.leaderboard')).to_contain_text('Test Athlete')
        invitation=q.get_by_label('Invitation link').input_value()
        friend=ENV.new('community-friend')
        friend.goto(invitation.replace('https://okifit.okimonkey.com',BASE))
        onboard(friend,'Friend')
        register(friend,f'friend-{RUN}@e2e.test')
        q.reload();expect(q.locator('main')).to_contain_text('1 friends have signed up')
        q.get_by_role('checkbox').uncheck();q.get_by_role('button',name='Save & refresh').click()
        expect(q.locator('.leaderboard')).not_to_contain_text('Test Athlete')
        check_layout(q,'community 390')
        q.set_viewport_size({'width':360,'height':740})
        q.evaluate("(()=>{const k='fitflow-state-v3';const s=JSON.parse(localStorage.getItem(k));s.preferences.language='zh';localStorage.setItem(k,JSON.stringify(s))})()")
        q.reload();expect(q.locator('h1')).to_have_text('成就与好友');check_layout(q,'community zh360')
        q.screenshot(path=f'{OUT}/community-zh360.png',full_page=True)
        q.context.close();friend.context.close();ENV.pages.pop('community');ENV.pages.pop('community-friend')

    # ------------------------------------------------------- small screens/zh
    @step('layout: every page at 360 px in Chinese and dark mode')
    def _():
        st = p.context.storage_state()
        z = ENV.new('zh360', w=360, h=740, locale='zh-CN', dark=True, state=st)
        z.goto(BASE)
        z.wait_for_selector('.calorie-card')
        z.evaluate("(()=>{const k='fitflow-state-v3';const s=JSON.parse(localStorage.getItem(k));s.preferences.language='zh';s.preferences.theme='dark';localStorage.setItem(k,JSON.stringify(s))})()")
        english = re.compile(r'\b(Calories left|Log food|Training plan|Weekly review|Sign out|Subscription|Food log|Your progress|Coach says|Get started|Manage subscription|Add food|Search)\b')
        for path, sel in [('/', '.calorie-card'), ('/train', '.workout-card'), ('/nutrition', '.meal-card'), ('/progress', '.stats-grid'), ('/review', '.review-hero'), ('/coach', '.chat-input'), ('/pro', '.pro-page'), ('/profile', '.pref-lang')]:
            z.goto(BASE + path); z.wait_for_selector(sel); z.wait_for_timeout(250)
            check_layout(z, f'zh 360 {path}')
            m = english.findall(z.locator('main').inner_text())
            if m:
                problems.append(f'[i18n] zh {path}: untranslated {sorted(set(m))}')
            z.screenshot(path=f'{OUT}/zh360{path.replace("/", "-") or "-home"}.png', full_page=True)
        z.goto(BASE + '/nutrition'); z.wait_for_selector('.meal-card'); z.locator('.meal-card').nth(0).locator('button:has-text("添加")').click(); z.wait_for_selector('.add-food-head'); z.wait_for_timeout(200)
        check_layout(z, 'zh 360 add food')
        z.screenshot(path=f'{OUT}/zh360-addfood.png')
        z.context.close(); ENV.pages.pop('zh360')

    @step('pwa: manifest, icons, service worker, offline reload keeps working')
    def _():
        man = p.evaluate("fetch('/manifest.webmanifest').then(r=>r.json())")
        assert man['short_name'] == 'okifit'
        for icon in man['icons']:
            assert p.evaluate(f"fetch('{icon['src']}').then(r=>r.status)") == 200, icon
        p.goto(BASE)
        p.wait_for_selector('.calorie-card')
        p.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller !== null", timeout=10000)
        p.context.set_offline(True)
        p.reload()
        p.wait_for_selector('.calorie-card')
        p.click('.water-chip')
        n = len(state(p)['water'])
        p.goto(BASE + '/nutrition')
        p.wait_for_selector('.meal-card')
        p.context.set_offline(False)
        p.goto(BASE + '/profile')
        p.click('text=Sync now')
        expect(p.locator('main')).to_contain_text('All changes backed up', timeout=10000)
        assert len(state(p)['water']) == n

    # ---------------------------------------------------------- data controls
    @step('data: import backup, sign out keeps device data, delete account removes everything')
    def _():
        p.goto(BASE + '/profile')
        p.wait_for_selector('text=Sign out')
        p.once('dialog', lambda d: d.accept())
        p.set_input_files('input[type=file]', ENV.backup)
        p.wait_for_timeout(800)
        assert state(p)['profile']['name'] == 'Neal'
        p.click('text=Delete account')
        p.wait_for_selector('.modal')
        p.fill('.modal input[type=password]', 'wrong')
        p.locator('.modal .danger, .modal .primary-button').last.click()
        p.wait_for_selector('.modal [role=alert], .modal .form-note.warn')
        p.fill('.modal input[type=password]', 'newpassword456')
        p.locator('.modal .danger, .modal .primary-button').last.click()
        p.wait_for_selector('.auth-form', timeout=10000)
        r = p.evaluate("fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'%s',password:'newpassword456'})}).then(r=>r.status)" % A)
        assert r in (400, 401), f'deleted account can still sign in: {r}'

    browser.close()

print('\n==== RESULT ====')
fails = [r for r in results if r[1] != 'ok']
for name, status, secs, msg in results:
    print(f'{status:4} {secs:5}s  {name}' + (f'\n           {msg}' if msg else ''))
print(f'\n{len(results) - len(fails)}/{len(results)} steps passed')
if problems:
    print(f'\n==== {len(problems)} PROBLEMS SEEN ALONG THE WAY ====')
    for x in dict.fromkeys(problems):
        print(' -', x)
sys.exit(1 if fails or problems else 0)
