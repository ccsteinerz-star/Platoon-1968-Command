// A night mission in the real page: darkness overlay, a flare, no page errors.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = []; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  const p = await b.newPage({ viewport: { width: 1400, height: 850 } }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file:///home/user/Platoon-1968-Command/index.html?mission=firebase_attack'); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Begin' }).click(); await p.waitForTimeout(300);
  await p.evaluate(() => { const w = window.__game.world; w.mission = { ...w.mission, night: true }; w.addFlare(w.lt.x + 25, w.lt.y - 10, 60, 60); window.__game.ui.setSpeed(1); });
  await p.waitForTimeout(3500);
  ok(await p.evaluate(() => window.__game.world.night === true && window.__game.world.flares.length === 1), 'night and a flare are on');
  await p.screenshot({ path: '/tmp/claude-0/s/198205305452/scratchpad/night.png' });
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2));
  await b.close(); process.exit(fails ? 1 : 0);
})();
