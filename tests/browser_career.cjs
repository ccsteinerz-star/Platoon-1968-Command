// The career hub in the real page: create a character, act, end weeks, events, a minigame, quit and continue, play to the tour end.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = []; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  const p = await b.newPage({ viewport: { width: 1366, height: 800 } }); p.on('pageerror', (e) => errs.push(e.message));
  const shot = process.env.SHOTS;
  const txt = () => p.locator('body').innerText();
  await p.goto('file:///home/user/Platoon-1968-Command/index.html'); await p.waitForTimeout(400);
  ok(/New career/.test(await txt()), 'the menu offers a new career');
  await p.getByText('New career').click({ force: true }); await p.waitForTimeout(200);
  await p.fill('#n', 'James Whitaker'); await p.fill('#t', 'Dayton, Ohio');
  if (shot) await p.screenshot({ path: shot + '/create.png' });
  await p.click('#ok'); await p.waitForTimeout(150);
  ok(/Report for duty/.test(await txt()), 'the character card appears');
  await p.click('#go'); await p.waitForTimeout(300);
  ok(await p.locator('#cr').isVisible(), 'the hub shows after creation');
  ok(/Actions left/.test(await txt()), 'actions left is shown');
  if (shot) await p.screenshot({ path: shot + '/hub.png' });
  for (const t of ['Platoon', 'Service record', 'Requisitions', 'War situation', 'Letters and diary', 'Money', 'Actions']) { await p.locator('#cr').getByText(t, { exact: true }).first().click({ force: true }); await p.waitForTimeout(80); }
  const wk0 = await p.evaluate(() => __game.career.d.week);
  await p.locator('[data-act="pt"]').click({ force: true }); await p.waitForTimeout(150);
  ok(await p.evaluate(() => __game.career.d.actionsLeft) === 2, 'an action costs one of the three');
  // a minigame: really play the rifle test, clicking whatever target is up
  const mg = p.locator('[data-act="rifle_qual"]');
  if (await mg.count() && await mg.isEnabled()) {
    await mg.click({ force: true }); await p.waitForTimeout(300); if (shot) await p.screenshot({ path: shot + '/mini.png' });
    ok(/Rifle qualification/i.test(await txt()), 'the rifle qualification opens');
    await p.click('#go'); const t0 = Date.now(); let hits = 0;
    while (Date.now() - t0 < 70000 && await p.locator('.range').count()) {
      const tg = p.locator('.range .tg:visible').first();
      if (await tg.count()) { const bx = await tg.boundingBox(); if (bx) { await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); hits++; } }
      await p.waitForTimeout(60);
    }
    ok(hits > 0, 'the targets can be clicked (' + hits + ' shots)');
    await p.waitForTimeout(300);
    ok(await p.evaluate(() => __game.career.d.actionsLeft) <= 1, 'the minigame result used up the actions');
    const ok2 = p.locator('#cr-mg .btn, .paper .btn').filter({ hasText: /OK|Continue|Close|Done/ }); if (await ok2.count()) await ok2.first().click({ force: true }).catch(() => {});
  }
  // quit and continue
  await p.locator('[data-quit]').click({ force: true }); await p.waitForTimeout(300);
  ok(/Continue career/.test(await txt()), 'a saved career can be continued');
  await p.getByText(/Continue career/).click({ force: true }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => __game.career.d.week) === wk0, 'the continued career is on the same week');
  // play to the tour end by clicking: end the week, answer events, take no patrols
  let guard = 0;
  while (guard++ < 400 && !(await p.locator('[data-end="menu"]').count())) {
    if (await p.locator('[data-ev]').count()) { await p.locator('[data-ev]').first().click({ force: true }); await p.waitForTimeout(40); continue; }
    if (await p.locator('[data-offer="no"]').count()) { await p.locator('[data-offer="no"]').first().click({ force: true }); await p.waitForTimeout(30); }
    const e = p.locator('[data-end-week]'); if (await e.count()) await e.first().click({ force: true });
    await p.waitForTimeout(25);
    const dismiss = p.locator('#cr .ok, #cr [data-dismiss]'); if (await dismiss.count()) await dismiss.first().click({ force: true }).catch(() => {});
  }
  ok(await p.locator('[data-end="menu"]').count() > 0, 'the tour ends with a summary');
  if (shot) await p.screenshot({ path: shot + '/end.png' });
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2));
  await b.close(); process.exit(fails ? 1 : 0);
})();
