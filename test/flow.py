# A whole school day with seven people in seven browsers, real Firebase code against the local emulator.
import subprocess, sys, json, re, urllib.request, os
from playwright.sync_api import sync_playwright
os.makedirs('shots', exist_ok=True)
srv = subprocess.Popen(['python3', '-m', 'http.server', '8124', '-d', 'www'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errs = []; fails = 0; U = 'http://localhost:8124/'
# lets a page live in another day: t-off moves its clock, t-real stops the app from correcting it
SHIFT = "(()=>{const R=Date,o=()=>+(localStorage.getItem('t-off')||0);window.__noskew=!!localStorage.getItem('t-real');class D extends R{constructor(...a){a.length?super(...a):super(R.now()+o())}static now(){return R.now()+o()}};window.Date=D})()"
def ok(name, v):
    global fails; print(('PASS ' if v else 'FAIL ') + name, flush=True); fails += not v
try:
    with sync_playwright() as p:
        br = p.chromium.launch(channel='chrome' if os.environ.get('CI') else None, args=['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        def person(n, **k):
            c = br.new_context(viewport={'width': 390, 'height': 844}, timezone_id='Africa/Dar_es_Salaam', service_workers='block', **k); c.add_init_script(SHIFT); g = c.new_page(); g.set_default_timeout(20000)
            g.on('pageerror', lambda e: errs.append(n + ': ' + str(e))); g.on('console', lambda m: errs.append(n + ': ' + m.text[:250]) if m.type in ('error', 'warning') and not re.search('ERR_INTERNET|transport errored|could not be loaded', m.text) else None); g.goto(U); return c, g
        T = lambda g: g.inner_text('#view')
        def A(g, a): g.locator(f'[data-a="{a}"]').last.click()
        def nav(g, t): g.click(f'#nav button:has-text("{t}")')
        def wait(g, s, name, sel='#view'):
            try: g.wait_for_function('([q,s])=>document.querySelector(q)?.innerText.includes(s)', arg=[sel, s], timeout=20000); ok(name, True)
            except Exception: ok(name, False); print('   saw:', g.inner_text(sel)[:500].replace('\n', ' | ')); g.screenshot(path=f'shots/fail-{fails}.png')
        def go(g): g.click('#go'); g.wait_for_function("!document.querySelector('#sheet').open || !document.querySelector('#go') || document.querySelector('#err')?.innerText", timeout=20000)
        def codes(g): g.wait_for_selector('.code'); r = g.locator('.code').all_inner_texts(); g.locator('#sheet [data-a=close]').click(); return r
        def signin(g, i, pw): g.fill('#li', i); g.fill('#lp', pw); g.click('#login button.p')
        def join(n, i, code, pw, **k): c, g = person(n, **k); signin(g, i, code); g.wait_for_selector('#setform'); g.fill('#p1', pw); g.fill('#p2', pw); g.click('#setform button.p'); g.wait_for_selector('#nav button'); return c, g
        def row(g, t): return g.locator('#view li.i', has_text=t).last
        # main administrator
        _, a = person('admin'); signin(a, 'economistlushiku@gmail.com', 'Uchumika'); a.wait_for_selector('[data-a=setup]'); A(a, 'setup'); a.wait_for_timeout(500); ok('weak administrator password refused', 'stronger' in a.inner_text('#err'))
        a.fill('#lp', 'Mlango-Mrefu-77'); A(a, 'setup'); wait(a, 'Check your email', 'administrator must verify the email'); A(a, 'verified'); a.wait_for_timeout(800); ok('not in before verifying', a.locator('#nav button:visible').count() == 0)
        o = json.load(urllib.request.urlopen('http://127.0.0.1:9099/emulator/v1/projects/demo-salama/oobCodes'))['oobCodes'][-1]['oobLink']; urllib.request.urlopen(o).read(); A(a, 'verified'); wait(a, '0 schools', 'administrator is in, no sample school')
        A(a, 'open|newschool'); a.fill('#sn', 'Tumaini Primary'); a.fill('#sa', 'Kawe'); a.fill('#nm', 'Grace Head'); a.fill('#ph', '0711 000 001'); go(a); hc = codes(a)[0]; wait(a, 'Grace Head', 'school registered'); a.screenshot(path='shots/admin.png', full_page=True)
        # head teacher sets up
        _, h = join('head', '0711000001', hc, 'headpass1'); wait(h, 'Set up your school', 'head teacher signs in')
        A(h, 'open|class'); h.fill('#cn', 'Standard 1'); h.fill('#nm', 'Tina Teacher'); h.fill('#ph', '0711000002'); go(h); tc = codes(h)[0]
        A(h, 'open|vehicle'); h.fill('#pl', 't 123 abc'); h.fill('#se', '30'); go(h); h.wait_for_timeout(500); A(h, 'open|vehicle'); h.fill('#pl', 'T 456 DEF'); h.fill('#se', '30'); go(h); h.wait_for_timeout(500)
        A(h, 'open|bus'); h.fill('#bn', 'Kawe bus'); h.fill('#sp', 'Kawe, Mwenge'); h.fill('#nm', 'Mary Matron'); h.fill('#ph', '0711000003'); go(h); mc = codes(h)[0]; nav(h, 'People'); wait(h, 'T 123 ABC', 'class, buses and route added')
        # teacher registers three children; two share a mother
        _, t = join('teacher', '0711000002', tc, 'teachpass1'); cc = []
        def add(name, par, ph, bus):
            A(t, 'open|student'); t.fill('#kn', name); t.select_option('#kb', label=bus); t.fill('#g1', par); t.fill('#t1', ph)
            if name == 'Ben Moshi': t.wait_for_function("document.querySelector('[data-match=t1]').innerText.includes('already registered')"); ok('known parent recognised', True)
            t.click('#go'); t.wait_for_function("document.querySelector('.code')||!document.querySelector('#sheet').open", timeout=20000); return codes(t)[0] if t.locator('.code').count() else None
        pc = add('Asha Moshi', 'Mama Moshi', '0711000004', 'By school bus'); r2 = add('Ben Moshi', 'Mama Moshi', '0711000004', 'By school bus'); ok('second child joins the same parent account', r2 is None); dc = add('Dan Walker', 'Baba Walker', '0711000005', 'No school bus'); wait(t, 'Dan Walker', 'teacher registered the class')
        _, m = join('parent', '0711000004', pc, 'mamapass1'); wait(m, 'Ben Moshi', 'parent sees both children'); ok('parent sees only own children', 'Dan' not in T(m))
        bc, b = join('matron', '0711000003', mc, 'matronpass1', geolocation={'latitude': -6.73, 'longitude': 39.22}, permissions=['geolocation']); wait(b, '2 children who use the school bus', 'matron is told who waits for a route'); wait(h, 'School bus children not on a route yet', 'head sees them too') if nav(h, 'Today') is None else 0
        def choose(n, stop): A(b, 'open|choose'); b.select_option('#sp', label=stop); ok('only bus children are offered', 'Dan' not in b.inner_text('#sheet')); b.locator('#kids label', has_text=n).locator('input').check(); b.screenshot(path='shots/choose.png'); go(b); b.wait_for_function("n=>document.querySelector('#view').innerText.includes(n)", arg=n)
        choose('Asha Moshi', 'Kawe'); choose('Ben Moshi', 'Mwenge'); wait(b, 'Children on this route (2)', 'matron chose her children'); wait(m, 'Kawe bus, Mwenge', 'parent sees the route'); wait(b, 'Which bus are you going with', 'matron must choose the bus'); ok('no start before choosing', b.locator('[data-a="start|am"]').count() == 0)
        b.click('.fleet button:has-text("T 456 DEF")'); b.click('[data-a="start|am"]'); wait(m, 'T 456 DEF', 'parent sees the plate of the day')
        row(b, 'Asha Moshi').locator('button.tk').click(); wait(m, 'On T 456 DEF (Kawe bus) to school', 'parent sees boarding live'); wait(b, 'Are you at Asha', 'asked to set the home on the map', '#sheet'); wait(b, 'exact to about', 'the phone finds the position', '#sheet'); b.wait_for_timeout(4000); b.screenshot(path='shots/home.png'); go(b); wait(b, 'home not on the map', 'only Ben is still without a home'); b.wait_for_function("(document.querySelector('#view').innerText.match(/home not on the map/g)||[]).length===1"); ok('home saved', 'home not on the map' not in row(b, 'Asha Moshi').inner_text())
        nav(b, 'Map'); b.wait_for_selector('.homemark'); ok('home shown on the bus map', b.inner_text('.homemark') == 'Asha'); b.wait_for_timeout(4000); b.screenshot(path='shots/busmap.png'); nav(b, 'Trip'); b.screenshot(path='shots/matron.png')
        nav(m, 'Map'); wait(m, 'Last position', 'parent sees the bus position'); m.wait_for_timeout(6000); m.screenshot(path='shots/map.png'); ok('bus marker with plate on the map', m.locator('.busmark').count() == 1 and 'T 456' in m.inner_text('.busmark')); nav(m, 'Children')
        # the network drops on the road
        bc.set_offline(True); b.wait_for_timeout(500); row(b, 'Ben Moshi').locator('button.tk').click(); wait(b, 'Are you at Ben', 'asked for the second child', '#sheet'); A(b, 'nohome'); b.wait_for_timeout(1200); ok('matron ticks without internet', 'On board' in row(b, 'Ben Moshi').inner_text() and 'No internet' in b.inner_text('#top')); row(b, 'Ben Moshi').locator('button.tk').click(); b.wait_for_timeout(300); bc.set_offline(False)
        b.wait_for_function("!document.querySelector('.net')", timeout=60000); ok('ticks sent when back online', True)
        A(b, 'open|arrive'); b.click('#go'); ok('empty-bus check is required', 'Walk through' in b.inner_text('#err')); b.check('#em'); go(b); wait(m, 'Did not board', 'parent told a child did not board'); wait(m, 'Where is Ben today?', 'parent is asked why'); m.screenshot(path='shots/parent.png', full_page=True)
        m.locator('.kid', has_text='Ben Moshi').locator('.ask button', has_text='Staying home').click(); m.select_option('#ab', ''); go(m); wait(m, 'Not coming today', 'absence sent')
        # class: Asha was on the bus but is not in class
        A(t, 'register'); wait(m, 'not in class', 'missing child raises an alert to the parent'); wait(h, 'child', 'head sees follow-up', '#nav') if False else nav(h, 'Today'); wait(h, 'Alerts today', 'head sees the alert'); h.screenshot(path='shots/head.png', full_page=True)
        row(t, 'Asha Moshi').locator('button.tk').click(); wait(m, 'In class since', 'alert closes when the child is in class'); row(t, 'Dan Walker').locator('button.tk').click(); wait(t, '2 of 3', 'attendance counted'); t.screenshot(path='shots/teacher.png', full_page=True)
        # going home
        b.click('[data-a="start|pm"]'); b.wait_for_selector('[data-a="open|depart"]'); A(b, 'open|depart'); wait(b, '1 not on the bus', 'departure check finds the missing child', '#sheet'); b.click('#sheet [data-a=close]'); row(b, 'Asha Moshi').locator('button.tk').click(); b.wait_for_timeout(400); A(b, 'open|depart'); wait(b, 'Everyone is on board', 'everyone on board', '#sheet'); go(b)
        A(b, 'finish'); b.wait_for_timeout(400); ok('cannot finish with a child on board', 'Still on board' in b.inner_text('#toast')); row(b, 'Asha Moshi').locator('button.tk').click(); b.wait_for_timeout(500); ok('a saved home is not asked again', not b.locator('#sheet[open]').count())
        # the parent's app is closed: only the background page runs
        mctx = m.context; bg = mctx.new_page(); bg.add_init_script("window.N=[];window.SalamaBg={notify:(t,x,m,u)=>window.N.push([t,x,m,u].join(' | ')),idle:()=>window.N.push('idle')}"); bg.on('pageerror', lambda e: errs.append('background: ' + str(e))); m.close(); bg.goto(U + 'background.html')
        try: bg.wait_for_function("window.N.some(x=>x.includes('got off the bus at Kawe'))", timeout=40000)
        except Exception: pass
        n = bg.evaluate('window.N'); print('\n'.join('   ' + x for x in n)); ok('closed app is notified of the drop-off', any('got off the bus at Kawe' in x and x.endswith('true') for x in n))
        m = mctx.new_page(); m.set_default_timeout(20000); m.goto(U); wait(m, 'Has Asha arrived home?', 'parent stays signed in and is asked'); m.locator('.ask button', has_text='home safe').click(); wait(m, 'Home, confirmed', 'parent confirms home'); wait(h, 'No child needs follow-up', 'head sees everyone accounted for')
        A(b, 'finish'); b.check('#em'); go(b); wait(b, 'Both trips are finished', 'trips finished')
        nav(m, 'Messages'); A(m, 'open|send'); m.fill('#tx', 'Thank you teacher'); go(m); nav(t, 'Messages'); wait(t, 'Thank you teacher', 'parent message reaches the teacher')
        nav(t, 'Class'); t.locator('[data-a^="open|report"]').click(); t.click('#go'); wait(t, 'Copy for Excel', 'monthly attendance', '#sheet'); t.locator('#sheet [data-a=close]').click()
        # a phone with the wrong date still works on the right day
        wc, w = person('wrong date'); w.goto(U); w.evaluate("localStorage.setItem('t-off', 864e5)"); w.reload(); w.wait_for_selector('#login'); signin(w, '0711000002', 'teachpass1'); wait(w, 'date or time on this phone is wrong', 'wrong phone date is noticed', '#top'); wait(w, '2 of 3', 'and the right day is shown'); w.close()
        # the next morning, with the parent's page left open overnight on "Home"
        ok('evening: Asha is home', 'Home, confirmed' in T(m) if nav(m, 'Children') is None else False)
        for g in (m, b, t, h): g.evaluate("localStorage.setItem('t-real', 1); localStorage.setItem('t-off', 864e5); window.__noskew = true")
        try: m.wait_for_function("!document.querySelector('#view').innerText.includes('Home, confirmed')", timeout=90000); ok('the page turns to the new day by itself', True)
        except Exception: ok('the page turns to the new day by itself', False)
        wait(m, 'Waiting for Kawe bus', 'new day starts empty'); b.evaluate("dispatchEvent(new Event('visibilitychange'))"); nav(b, 'Trip'); wait(b, 'Which bus are you going with', 'matron chooses again'); b.click('.fleet button:has-text("T 123 ABC")'); b.click('[data-a="start|am"]'); row(b, 'Asha Moshi').locator('button.tk').click()
        wait(m, 'On T 123 ABC (Kawe bus) to school', 'next morning: parent sees the child on the bus'); m.screenshot(path='shots/day2.png', full_page=True)
        ok('yesterday is not mixed in', 'Home, confirmed' not in T(m)); A(b, 'open|arrive'); b.check('#em'); go(b); wait(m, 'Arrived at school', 'next morning: arrival'); t.evaluate("dispatchEvent(new Event('visibilitychange'))"); wait(t, '0 of 3', 'teacher starts a new register'); row(t, 'Asha Moshi').locator('button.tk').click(); wait(m, 'In class since', 'next morning: in class')
        # assistant
        nav(a, 'Assistants'); A(a, 'open|assistant'); a.fill('#nm', 'Joy Helper'); a.fill('#ph', '0711000009'); go(a); jc = codes(a)[0]; _, j = join('assistant', '0711000009', jc, 'joypass12'); j.click('.roles button:has-text("Tumaini")'); j.click('.roles button:has-text("Standard 1")'); A(j, 'open|student'); j.fill('#kn', 'Eli New'); j.fill('#g1', 'Mama Eli'); j.fill('#t1', '0711000010'); go(j); codes(j); wait(j, 'Eli New', 'assistant registers a student'); wait(a, 'registered a student', 'administrator sees the assistant’s work'); a.screenshot(path='shots/assist.png', full_page=True)
        a.locator('[data-c=assist]').click(); wait(j, 'assistant access is off', 'assistant is stopped at once')
        # controls
        nav(a, 'Schools'); a.wait_for_selector('#ft_parentMap'); a.uncheck('#ft_parentMap'); m.wait_for_function("!document.querySelector('#nav').innerText.includes('Map')"); ok('parents lose the map', True)
        a.locator('li', has_text='Mama Moshi').locator('input').uncheck(); nav(m, 'Children'); wait(m, 'Live updates are turned off', 'one parent is cut off')
        a.locator('li', has_text='Baba Walker').locator('[data-a^=resetpw]').click(); a.locator('li', has_text='Baba Walker').locator('[data-a^=resetpw]').click(); nc = codes(a)[0]; _, d = person('father'); signin(d, '0711000005', dc); d.wait_for_function("document.querySelector('#err').innerText"); ok('old password stops working', 'not correct' in d.inner_text('#err')); signin(d, '0711000005', nc); d.wait_for_selector('#setform'); ok('new password works', True)
        A(a, 'pause'); wait(a, 'Stops tonight', 'stopping waits until children are home'); A(a, 'pause')
        A(h, 'account'); A(h, 'logout'); h.wait_for_selector('#login'); signin(h, '0711000002', 'teachpass1'); wait(h, 'Standard 1', 'another person signs in on the same phone')
except Exception as e: print('FAIL stopped:', str(e)[:900]); fails += 1
finally: srv.kill()
print('\n'.join('console ' + e for e in errs[-25:])); print('failures:', fails); sys.exit(1 if fails else 0)
