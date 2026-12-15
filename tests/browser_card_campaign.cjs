// UI test: the soldier card opens and closes (X, Esc, click outside) in EVERY mission of a campaign, not only the first.
// Needs Playwright and Chromium. Run: node tests/build then node tests/browser_card_campaign.cjs [missions]
const { chromium } = require('playwright');
const want = Number(process.argv[2] || 4);
(async () => {
  const b = await chromium.launch(); const errs = []; let fails = 0, missions = 0, ended = false;
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('pc_autopause', 'off'); } catch (e) { /* none */ } }); // the game would pause and move the camera at the first contact, under the test's clicks
  await p.goto('file:///home/user/Platoon-1968-Command/index.html?legacy=1'); await p.waitForTimeout(400);
  await p.getByText('New campaign').click(); await p.waitForTimeout(300);
  await p.fill('#lt-name', 'James Whitaker'); await p.fill('#lt-town', 'Dayton, Ohio');
  await p.locator('input[name=lt-com]').first().check(); await p.locator('input[name=lt-pri]').nth(1).check();
  for (const i of [0, 1]) await p.locator('input[name=lt-str]').nth(i).check();
  await p.locator('input[name=lt-fla]').nth(0).check();
  await p.getByText('Take command').click(); await p.waitForTimeout(400);
  const first = await p.evaluate(() => document.querySelector('.modal') && document.querySelector('.modal').innerText);
  ok(/Reception|Camp Evans/.test(first || ''), 'a new campaign opens at the rear base reception, not a firebase');
  const vis = () => p.evaluate(() => !document.querySelector('.card2').classList.contains('hidden'));
  const cardTest = async (n) => {
    const pos = (i) => p.evaluate((i) => { const g = window.__game, u = g.world.usUnits.filter((x) => x.status !== 'gone')[i], r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left + g.cam.sx(u.x), y: r.top + g.cam.sy(u.y) }; }, i);
    const open = async (i) => { const q = await pos(i); await p.mouse.click(q.x, q.y); await p.waitForTimeout(250); const v = await vis(); if (!v) console.log('DEBUG modal:', (await p.locator('.modal').first().innerText()).slice(0, 200), q, await p.evaluate((q) => { const e = document.elementFromPoint(q.x, q.y); const g = window.__game; return { el: e && (e.tagName + '.' + e.className), modalHidden: document.querySelector('.modal').classList.contains('hidden'), inspect: !!g.ui.inspect, tick: g.world.tick, cam: [g.cam.x, g.cam.y, g.cam.zoom], n: g.world.usUnits.length }; }, q)); return v; };
    ok(await open(5), `mission ${n}: clicking a man opens his card`);
    await p.locator('#cx').click(); await p.waitForTimeout(200); ok(!(await vis()), `mission ${n}: the X closes it`);
    await open(5); await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok(!(await vis()), `mission ${n}: Esc closes it`);
    await open(5); await p.mouse.click(640, 140); await p.waitForTimeout(200); ok(!(await vis()), `mission ${n}: clicking outside closes it`);
    // a slow, human click while the game is RUNNING (the card re-renders under the cursor every few ticks)
    await p.evaluate(() => window.__game.ui.setSpeed(4)); await open(5);
    const bb = await p.locator('#cx').boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.waitForTimeout(500); await p.mouse.up(); await p.waitForTimeout(200);
    ok(!(await vis()), `mission ${n}: a slow click on the X closes it while the game runs`);
    await p.evaluate(() => window.__game.ui.setSpeed(0));
    await open(5); await p.locator('#cx').click({ position: { x: 4, y: 4 } }); await p.waitForTimeout(200); ok(!(await vis()), `mission ${n}: the X closes it at its corner too`);
  };
  const btnTexts = () => p.locator('.modal button').allInnerTexts();
  for (let i = 0; i < 700 && missions < want; i++) {
    const btns = await btnTexts();
    if (btns.some((t) => /Company CP/.test(t))) {
      await p.getByRole('button', { name: 'Company CP' }).click(); await p.waitForTimeout(100);
      const go = p.getByRole('button', { name: /^Go out/ });
      if (await go.count()) {
        await go.click(); await p.waitForTimeout(300);
        if (await p.locator('.modal').first().innerText().then((t) => /Who goes/.test(t)).catch(() => false)) await p.getByRole('button', { name: /^Go out/ }).first().click();
        if (await p.getByRole('button', { name: 'Not now' }).count()) { await p.locator('.modal .btns button').first().click(); await p.waitForTimeout(200); await p.getByRole('button', { name: 'Back to the base' }).click(); await p.waitForTimeout(200); continue; } // a non-combat detail: no map fight
        await p.getByRole('button', { name: 'Begin' }).click().catch(() => {}); await p.waitForTimeout(300);
        missions++; await cardTest(missions);
        await p.evaluate(() => { const g = window.__game; g.ui.setSpeed(0); for (let k = 0; k < 26000 && !g.world.result; k++) g.world.step(); });
        await p.waitForTimeout(500);
        const back = p.getByRole('button', { name: /Back to the firebase|Back to the base/ }); if (await back.count()) await back.click(); else { if (missions >= want) break; console.log('no back button after mission', missions, await btnTexts(), (await p.locator('.modal').first().innerText()).slice(0, 200)); break; }
        await p.waitForTimeout(300); continue;
      }
      await p.getByRole('button', { name: 'Back to the base' }).click();
    }
    const end = p.getByRole('button', { name: /End the day|Turn in/ });
    if (await end.count()) { await end.first().click(); await p.waitForTimeout(100); const any = p.getByRole('button', { name: /End the day anyway|^End the day$/ }); if (await any.count()) await any.first().click(); await p.waitForTimeout(200); continue; }
    const tryp = async (re) => { const l = p.getByRole('button', { name: re }); if (await l.count()) { await l.first().click(); await p.waitForTimeout(200); return true; } return false; };
    if (await tryp(/Nobody goes/) || await tryp(/Skip the arrival/) || await tryp(/Continue|Finish in-processing/) || await tryp(/^Rest/) || await tryp(/Next day|Back to the firebase|Back to the base/) || await tryp(/Stay with the platoon/) || await tryp(/Take the standard|Say little|Report to the S-1/)) continue;
    const tx = await p.locator('.modal').first().innerText(); if (/telegram|came home/.test(tx)) { ended = true; break; } console.log('stuck, buttons:', btns, tx.slice(0, 300)); break;
  }
  ok(missions >= want || (ended && missions >= 1), `played ${missions} missions`); ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all card UI tests passed'); process.exit(fails ? 1 : 0);
})();
