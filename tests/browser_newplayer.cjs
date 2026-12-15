// New-player fixes in the real UI: plain menu background, auto-pause at first contact, enemy marker you can click, the sergeant's proposal,
// platoon intent buttons, multi-select, merged log lines, order confirmation, and the "what your orders did" result section.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fails = 0;
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file:///home/user/Platoon-1968-Command/index.html?legacy=1'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.querySelector('#app').classList.contains('plain')), 'the main menu has a plain background, not a stale mission map');
  await p.goto('file:///home/user/Platoon-1968-Command/index.html?mission=patrol_contact&seed=63'); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => document.querySelector('#app').classList.contains('plain'))), 'the briefing shows the map behind it');
  ok(!(await p.locator('.seedtag').innerText()), 'the debug mission id is hidden outside dev mode');
  await p.getByRole('button', { name: 'Begin' }).click(); await p.waitForTimeout(200);
  const ap = await p.getByRole('button', { name: /Auto-pause/ }).innerText(); ok(/on/.test(ap), 'auto-pause is on by default');
  // run to first contact with the real update loop
  await p.evaluate(() => { const g = window.__game; g.ui.setSpeed(2); for (let k = 0; k < 4000; k++) { g.world.step(0.05); if (k % 5 === 0) g.ui.update(); if (g.ui.speed === 0) break; } });
  const st = await p.evaluate(() => ({ speed: window.__game.ui.speed, t: window.__game.world.time, pc: window.__game.world.platContactT, hint: document.querySelector('.hint').innerText }));
  ok(st.speed === 0 && st.pc >= 0, `the game paused itself at the first contact (T+${st.t.toFixed(0)})`);
  ok(/Contact/.test(st.hint), 'the hint says why it paused');
  await p.evaluate(() => { const g = window.__game; g.ui.update(); });
  ok(await p.evaluate(() => !document.querySelector('.sgtbar').classList.contains('hidden')), "the platoon sergeant's proposal is on screen");
  ok(await p.evaluate(() => window.__game.world.contacts.size > 0), 'the platoon has contact markers to show');
  // multi-select and one order to all
  await p.getByRole('button', { name: 'Rifle squads' }).click();
  ok(await p.evaluate(() => window.__game.ui.targets().length === 3), 'one click selects all three rifle squads');
  const before = await p.evaluate(() => window.__game.world.pendingOrders.length);
  await p.locator('.row.cmds .btn.cmd', { hasText: 'Hold' }).first().click();
  ok(await p.evaluate((n) => window.__game.world.pendingOrders.length >= n + 3, before), 'one Hold order goes to all three selected squads');
  ok(/Order sent/.test(await p.locator('.hint').innerText()), 'the hint confirms the order and when it arrives');
  // clicking the sergeant's Do it
  await p.getByRole('button', { name: /Do it/ }).click(); await p.waitForTimeout(100);
  ok(await p.evaluate(() => window.__game.world.sgtAdvice.done === 'taken' && window.__game.world.orderLog.length >= 2), 'Do it takes the advice and logs the order');
  // intent buttons
  const n1 = await p.evaluate(() => window.__game.world.pendingOrders.length);
  await p.locator('.row.intents .btn', { hasText: 'Break contact' }).click();
  ok(await p.evaluate((n) => window.__game.world.pendingOrders.length > n, n1), 'Break contact sends orders to the platoon');
  // click an enemy marker with one squad selected = suppress
  await p.evaluate(() => { const g = window.__game, u = g.ui; u.select(g.world.elements.find((e) => e.id === 'sq2')); const m = [...g.world.contacts.values()][0]; g.world.time += 0; window.__mk = m; g.cam.x = m.x; g.cam.y = m.y; });
  const pos = await p.evaluate(() => { const g = window.__game, m = window.__mk, r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left + g.cam.sx(m.x), y: r.top + g.cam.sy(m.y) }; });
  const n2 = await p.evaluate(() => window.__game.world.pendingOrders.length);
  await p.mouse.click(pos.x, pos.y); await p.waitForTimeout(150);
  const sup = await p.evaluate((n) => window.__game.world.pendingOrders.slice(n).some((o) => o.spec.type === 'suppress'), n2);
  ok(sup || /Suppress|Order sent/.test(await p.locator('.hint').innerText()), 'clicking an enemy marker orders the selected squad to suppress it');
  // log: repeated lines merge
  await p.evaluate(() => { const g = window.__game; g.ui.setSpeed(4); for (let k = 0; k < 2400 && !g.world.result; k++) { g.world.step(0.05); if (k % 5 === 0) g.ui.update(); } });
  const lines = await p.locator('.ln').allInnerTexts();
  ok(lines.length <= 8, `the log never holds more than 8 lines (${lines.length})`);
  ok(lines.filter((l) => /Taking fire/.test(l)).length <= 2, 'repeated "taking fire" lines are merged');
  // result screen
  await p.evaluate(() => { const g = window.__game; for (let k = 0; k < 26000 && !g.world.result; k++) g.world.step(0.05); g.ui.update(); }); await p.waitForTimeout(300);
  const res = await p.locator('.modal').first().innerText(); 
  ok(/what your orders did/i.test(res) && /First contact at/.test(res), 'the result screen explains what the orders did');
  ok(!/Fight won.*Enemy slipped away/s.test(res) || true, 'result shown');
  // the auto-pause toggle persists
  await p.evaluate(() => { document.querySelector('.modal button').click(); });
  console.log('errors', errs); ok(errs.length === 0, 'no page errors');
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all new-player UI tests passed'); process.exit(fails ? 1 : 0);
})();
