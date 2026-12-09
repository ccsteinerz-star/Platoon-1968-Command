# Browser check: serve the project, drive the UI headlessly in Chrome, save screenshots + console errors.
import sys, time, subprocess, os
from playwright.sync_api import sync_playwright
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
os.makedirs(out, exist_ok=True)
srv = subprocess.Popen(['python3', '-m', 'http.server', '8765', '--directory', root], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for name, vp, mobile in [('laptop', {'width': 1280, 'height': 760}, False)]:  # PC only, per the user
            ctx = b.new_context(viewport=vp, has_touch=mobile, is_mobile=mobile, device_scale_factor=1)
            pg = ctx.new_page()
            pg.on('console', lambda m: errs.append(f'{name} console {m.type}: {m.text}') if m.type in ('error', 'warning') else None)
            pg.on('pageerror', lambda e: errs.append(f'{name} pageerror: {e}'))
            pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(800)
            pg.screenshot(path=f'{out}/{name}_1_brief.png')
            pg.click('text=Begin patrol'); pg.wait_for_timeout(500)
            # run the sim fast until contact using the exposed game object
            pg.evaluate("() => { const g = window.__game; g.ui.setSpeed(0); const w = g.world; for (let i=0;i<20*230 && w.ambush.mode==='hidden';i++) w.step(); }")
            pg.wait_for_timeout(300)
            pg.screenshot(path=f'{out}/{name}_2_precontact.png')
            pg.evaluate("() => { const g = window.__game; const w = g.world; for (let i=0;i<20*14;i++) w.step(); g.ui.setSpeed(0); }")
            pg.wait_for_timeout(300)
            pg.screenshot(path=f'{out}/{name}_3_contact.png')
            # select second squad and place an assault order via real UI events
            pg.evaluate("() => { const g = window.__game; g.ui.follow=false; g.ui.select(g.world.elById.sq2); g.ui.refreshTop(); }")
            pg.click('button.cmd >> nth=3'); pg.wait_for_timeout(200)
            pg.screenshot(path=f'{out}/{name}_4_targeting.png')
            pg.mouse.click(vp['width']//2, vp['height']//3); pg.wait_for_timeout(300)
            pg.evaluate("() => { const g = window.__game; g.ui.setSpeed(1); }")
            pg.wait_for_timeout(2500)
            pg.screenshot(path=f'{out}/{name}_5_ordered.png')
            ctx.close()
        b.close()
finally:
    srv.terminate()
print('errors:', errs if errs else 'none')
