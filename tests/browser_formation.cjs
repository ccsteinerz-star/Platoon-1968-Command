// Formation UI in the real page: buttons exist, a manual formation and technique stick on the squad, a platoon move is accepted, the card shows the formation icon.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = []; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  const p = await b.newPage({ viewport: { width: 1400, height: 850 } }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file:///home/user/Platoon-1968-Command/index.html?mission=patrol_contact'); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Begin' }).click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /More: route/ }).click();
  for (const t of ['stagger', 'wedge', 'vee', 'bounding', 'overwatch']) ok(await p.getByRole('button', { name: t, exact: true }).count() === 1, 'button: ' + t);
  ok(await p.getByRole('button', { name: 'Platoon wedge' }).count() === 1 && await p.getByRole('button', { name: 'Hold and return fire' }).count() === 1, 'platoon and standing-order buttons exist');
  await p.evaluate(() => { const g = window.__game; g.ui.select(g.world.elById.sq2); });
  await p.getByRole('button', { name: 'wedge', exact: true }).click(); await p.getByRole('button', { name: 'bounding', exact: true }).click();
  ok(await p.evaluate(() => { const s = window.__game.world.elById.sq2.settings; return s.formation === 'wedge' && s.technique === 'bounding'; }), 'the chosen formation and technique are stored on the squad');
  await p.getByRole('button', { name: 'Hold and return fire' }).click();
  ok(await p.evaluate(() => window.__game.world.elById.sq2.settings.onContact === 'hold'), 'the standing order is stored on the squad');
  await p.getByRole('button', { name: 'Platoon column' }).click();
  const pt = await p.evaluate(() => { const g = window.__game, u = g.world.lt, r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left + g.cam.sx(u.x + 60), y: r.top + g.cam.sy(u.y - 20) }; });
  await p.mouse.click(pt.x, pt.y); await p.waitForTimeout(300);
  ok(await p.evaluate(() => window.__game.world.pendingOrders.length >= 4), 'a platoon move sends orders to the squads');
  await p.evaluate(() => { window.__game.ui.setSpeed(4); }); await p.waitForTimeout(6000);
  const pos = await p.evaluate(() => { const g = window.__game, u = g.world.elById.sq2.units[3]; g.ui.follow = false; g.cam.x = u.x; g.cam.y = u.y; const r = document.querySelector('canvas').getBoundingClientRect(); window.__game.ui.setSpeed(0); return { x: r.left + g.cam.sx(u.x), y: r.top + g.cam.sy(u.y) }; });
  await p.mouse.click(pos.x, pos.y); await p.waitForTimeout(400);
  { const ct = await p.locator('.card2').innerText(); console.log('CARD>', ct.slice(0, 300).replace(/\n/g, ' / ')); ok(/Wedge|Staggered|File|Line|Vee/i.test(ct), 'the soldier card shows the formation'); }
  await p.screenshot({ path: '/tmp/claude-0/s/198205305452/scratchpad/formation.png' });
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2));
  await b.close(); process.exit(fails ? 1 : 0);
})();
